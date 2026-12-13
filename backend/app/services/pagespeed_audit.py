import logging
from typing import Any, Dict, Optional

import httpx

from app.models.schemas import BrowserTelemetry
from app.security.ssrf import SSRFValidationError, validate_public_url
from app.services.browser_audit import BrowserAuditPackage

logger = logging.getLogger(__name__)

PAGESPEED_ENDPOINT = 'https://www.googleapis.com/pagespeedonline/v5/runPagespeed'


def _audit_numeric(audits: Dict[str, Any], key: str) -> Optional[float]:
    audit = audits.get(key)
    if not isinstance(audit, dict):
        return None
    val = audit.get('numericValue')
    return float(val) if isinstance(val, (int, float)) else None


def _audit_failure_count(audits: Dict[str, Any], key: str) -> Optional[int]:
    audit = audits.get(key)
    if not isinstance(audit, dict):
        return None
    mode = audit.get('scoreDisplayMode')
    if mode in ('notApplicable', 'informative', 'manual'):
        return 0
    score = audit.get('score')
    details = audit.get('details')
    items = details.get('items') if isinstance(details, dict) else None
    if isinstance(items, list):
        return len(items)
    if score == 1:
        return 0
    if score is not None and score < 1:
        return 1
    return None


def parse_pagespeed_payload(data: Dict[str, Any]) -> BrowserAuditPackage:
    """
    Converts a Google PageSpeed Insights v5 JSON response into BrowserAuditPackage
    so performance and accessibility analyzers get real browser telemetry without local Chromium.
    """
    lh = data.get('lighthouseResult')
    if not isinstance(lh, dict):
        return BrowserAuditPackage(
            telemetry=BrowserTelemetry(tested=False, error='Missing lighthouseResult in PageSpeed response.')
        )

    audits = lh.get('audits')
    if not isinstance(audits, dict):
        return BrowserAuditPackage(
            telemetry=BrowserTelemetry(tested=False, error='Missing audits in PageSpeed response.')
        )

    ttfb = _audit_numeric(audits, 'server-response-time')
    fcp = _audit_numeric(audits, 'first-contentful-paint')
    lcp = _audit_numeric(audits, 'largest-contentful-paint')
    cls_val = _audit_numeric(audits, 'cumulative-layout-shift')
    tbt = _audit_numeric(audits, 'total-blocking-time')
    speed_index = _audit_numeric(audits, 'speed-index')
    load_ms = (
        _audit_numeric(audits, 'interactive')
        or speed_index
        or lcp
    )

    categories = lh.get('categories') if isinstance(lh.get('categories'), dict) else {}

    def _cat_score(cat_key: str) -> Optional[float]:
        cat = categories.get(cat_key)
        if isinstance(cat, dict) and isinstance(cat.get('score'), (int, float)):
            return round(float(cat['score']) * 100.0, 1)
        return None

    net_audit = audits.get('network-requests')
    net_items = (
        net_audit.get('details', {}).get('items')
        if isinstance(net_audit, dict) and isinstance(net_audit.get('details'), dict)
        else None
    )
    total_requests = len(net_items) if isinstance(net_items, list) else None

    total_bytes = _audit_numeric(audits, 'total-byte-weight')
    if total_bytes is None and isinstance(net_items, list):
        total_bytes = sum(
            float(item.get('transferSize') or 0)
            for item in net_items
            if isinstance(item, dict)
        )
    transfer_kb = round(total_bytes / 1024.0, 1) if total_bytes is not None else None

    console_errors = _audit_failure_count(audits, 'errors-in-console') or 0
    contrast_violations = _audit_failure_count(audits, 'color-contrast')

    has_any_metric = any(v is not None for v in (fcp, lcp, cls_val, ttfb))
    final_url = lh.get('finalDisplayedUrl') or lh.get('finalUrl')

    screenshot_audit = audits.get('final-screenshot')
    raw_shot = (
        screenshot_audit.get('details', {}).get('data')
        if isinstance(screenshot_audit, dict) and isinstance(screenshot_audit.get('details'), dict)
        else None
    )
    screenshot_data_url = (
        raw_shot
        if isinstance(raw_shot, str) and raw_shot.startswith('data:image/')
        else None
    )

    telemetry = BrowserTelemetry(
        tested=has_any_metric,
        ttfb_ms=round(ttfb, 1) if ttfb is not None else None,
        fcp_ms=round(fcp, 1) if fcp is not None else None,
        lcp_ms=round(lcp, 1) if lcp is not None else None,
        cls=round(cls_val, 3) if cls_val is not None else None,
        tbt_ms=round(tbt, 1) if tbt is not None else None,
        speed_index_ms=round(speed_index, 1) if speed_index is not None else None,
        load_time_ms=round(load_ms, 1) if load_ms is not None else None,
        total_requests=total_requests,
        transfer_kb=transfer_kb,
        console_errors=console_errors,
        contrast_violations=contrast_violations,
        lighthouse_performance=_cat_score('performance'),
        lighthouse_accessibility=_cat_score('accessibility'),
        lighthouse_seo=_cat_score('seo'),
        screenshot_data_url=screenshot_data_url,
        error=None if has_any_metric else 'PageSpeed Insights returned no browser timing metrics.',
    )
    return BrowserAuditPackage(
        telemetry=telemetry,
        rendered_html=None,
        final_url=final_url if isinstance(final_url, str) else None,
    )


async def run_pagespeed_browser_audit(
    url: str,
    api_key: str = '',
    timeout_seconds: float = 40.0,
) -> BrowserAuditPackage:
    """
    Remote Lighthouse telemetry fallback via Google PageSpeed Insights v5 API.
    Uses near-zero memory on constrained hosts (e.g. Render 512MB free tier).
    """
    try:
        clean_url = validate_public_url(url)
    except SSRFValidationError as exc:
        return BrowserAuditPackage(telemetry=BrowserTelemetry(tested=False, error=str(exc)))

    params: list[tuple[str, str]] = [
        ('url', clean_url),
        ('strategy', 'desktop'),
        ('category', 'performance'),
        ('category', 'accessibility'),
        ('category', 'best-practices'),
        ('category', 'seo'),
    ]
    if api_key.strip():
        params.append(('key', api_key.strip()))

    try:
        async with httpx.AsyncClient(timeout=timeout_seconds) as client:
            resp = await client.get(PAGESPEED_ENDPOINT, params=params)
        if resp.status_code != 200:
            msg = f'PageSpeed Insights API returned HTTP {resp.status_code}.'
            logger.warning('%s Body: %s', msg, resp.text[:250])
            return BrowserAuditPackage(telemetry=BrowserTelemetry(tested=False, error=msg))
        return parse_pagespeed_payload(resp.json())
    except Exception as exc:
        logger.warning('PageSpeed Insights audit failed for %s: %s', clean_url, exc)
        return BrowserAuditPackage(
            telemetry=BrowserTelemetry(tested=False, error=f'PageSpeed fallback failed: {exc}')
        )
