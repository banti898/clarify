from datetime import datetime, timezone
import logging

from app.analyzers.accessibility import analyze_accessibility
from app.analyzers.performance import analyze_performance
from app.analyzers.security import analyze_security
from app.analyzers.seo import analyze_seo
from app.config import Settings
from app.models.schemas import AuditReportResponse, BrowserTelemetry
from app.security.ssrf import SSRFValidationError, validate_public_url
from app.services.browser_audit import BrowserAuditPackage, run_headless_browser_audit
from app.services.crawler import crawl_website
from app.services.pagespeed_audit import run_pagespeed_browser_audit
from app.services.recommender import build_rule_based_recommendations
from app.services.scoring import compute_scores_and_summary
from app.storage.repository import ScanRepository

logger = logging.getLogger(__name__)


async def execute_audit_pipeline(
    scan_id: str,
    raw_url: str,
    settings: Settings,
    repo: ScanRepository,
) -> None:
    try:
        # Stage 1: Validating
        await repo.update_scan(
            scan_id,
            {
                'status': 'running',
                'current_stage': 'validating',
                'message': 'Verifying public DNS resolution and SSRF safety...',
            },
        )
        normalized_url = validate_public_url(raw_url)

        # Stage 2: Headless Browser Render + Multi-Page Crawl (stage stays monotonic for UI)
        await repo.update_scan(
            scan_id,
            {
                'url': normalized_url,
                'current_stage': 'crawling',
                'message': 'Launching headless browser render pass & discovering internal pages...',
            },
        )
        browser_pkg = BrowserAuditPackage(
            telemetry=BrowserTelemetry(tested=False, error='Headless browser disabled in config.')
        )

        prefer_psi = (
            settings.prefer_pagespeed_when_configured
            and bool(settings.pagespeed_api_key.strip())
            and settings.enable_pagespeed_fallback
        )

        if prefer_psi:
            await repo.update_scan(
                scan_id,
                {
                    'current_stage': 'crawling',
                    'message': 'Fetching Lighthouse Core Web Vitals & telemetry via PageSpeed Insights...',
                },
            )
            browser_pkg = await run_pagespeed_browser_audit(
                normalized_url,
                api_key=settings.pagespeed_api_key,
                timeout_seconds=settings.pagespeed_timeout_seconds,
            )

        if not browser_pkg.telemetry.tested and settings.enable_headless_browser:
            await repo.update_scan(
                scan_id,
                {
                    'current_stage': 'crawling',
                    'message': 'Launching headless browser render pass & discovering internal pages...',
                },
            )
            browser_pkg = await run_headless_browser_audit(
                normalized_url,
                timeout_ms=settings.browser_timeout_ms,
            )

        if not browser_pkg.telemetry.tested and settings.enable_pagespeed_fallback and not prefer_psi:
            await repo.update_scan(
                scan_id,
                {
                    'current_stage': 'crawling',
                    'message': 'Fetching remote Lighthouse Core Web Vitals & contrast telemetry...',
                },
            )
            psi_pkg = await run_pagespeed_browser_audit(
                normalized_url,
                api_key=settings.pagespeed_api_key,
                timeout_seconds=settings.pagespeed_timeout_seconds,
            )
            if psi_pkg.telemetry.tested:
                browser_pkg = psi_pkg

        browser_telemetry = browser_pkg.telemetry
        rendered_html = browser_pkg.rendered_html

        await repo.update_scan(
            scan_id,
            {
                'url': browser_pkg.final_url or normalized_url,
                'current_stage': 'crawling',
                'message': f'Crawling homepage and up to {settings.max_crawl_pages} internal pages...',
            },
        )

        async def _on_progress(count: int) -> None:
            await repo.update_scan(scan_id, {'pages_scanned': count})

        crawl = await crawl_website(
            normalized_url,
            max_pages=settings.max_crawl_pages,
            timeout_seconds=settings.http_timeout_seconds,
            on_page_crawled=_on_progress,
        )

        if not crawl.pages or crawl.pages[0].status_code == 0:
            err_msg = crawl.pages[0].error if crawl.pages else 'Unable to fetch target website.'
            raise RuntimeError(err_msg or 'Target website did not return a valid HTTP response.')

        # Stage 3: SEO Analysis
        await repo.update_scan(
            scan_id,
            {
                'current_stage': 'seo',
                'message': 'Inspecting SEO metadata, headings, sitemap, robots.txt, and links...',
            },
        )
        seo_findings = analyze_seo(crawl, rendered_html=rendered_html)

        # Stage 4: Performance & Security Analysis
        await repo.update_scan(
            scan_id,
            {
                'current_stage': 'performance',
                'message': 'Evaluating Core Web Vitals, payload metrics, and security headers...',
            },
        )
        perf_findings = analyze_performance(crawl, browser_telemetry, rendered_html=rendered_html)
        sec_findings = analyze_security(crawl)

        # Stage 5: Accessibility & Weighted Scoring
        await repo.update_scan(
            scan_id,
            {
                'current_stage': 'accessibility',
                'message': 'Evaluating accessibility structure, contrast, and computing weighted scores...',
            },
        )
        a11y_findings = analyze_accessibility(crawl, browser_telemetry, rendered_html=rendered_html)

        all_findings = seo_findings + perf_findings + sec_findings + a11y_findings
        scores, summary = compute_scores_and_summary(all_findings, browser=browser_telemetry)

        # Stage 6: Rule-Based Recommendations
        await repo.update_scan(
            scan_id,
            {
                'current_stage': 'ai_analysis',
                'message': 'Synthesizing prioritized developer fixes and exportable report...',
            },
        )
        recommendations = build_rule_based_recommendations(
            crawl.final_url,
            scores,
            summary,
            all_findings,
        )

        report = AuditReportResponse(
            scan_id=scan_id,
            url=crawl.final_url,
            scanned_at=datetime.now(timezone.utc),
            pages_scanned=len(crawl.pages),
            crawled_urls=[p.final_url for p in crawl.pages],
            scores=scores,
            summary=summary,
            findings=all_findings,
            ai_recommendations=recommendations,
            browser_telemetry=browser_telemetry,
            raw_metrics={
                'homepage_status': crawl.pages[0].status_code,
                'homepage_response_ms': crawl.pages[0].response_time_ms,
                'homepage_bytes': crawl.pages[0].content_bytes,
                'homepage_wire_bytes': crawl.pages[0].wire_bytes,
                'robots_status': crawl.robots_status,
                'sitemap_status': crawl.sitemap_status,
            },
        )

        await repo.update_scan(
            scan_id,
            {
                'status': 'completed',
                'current_stage': 'ai_analysis',
                'pages_scanned': len(crawl.pages),
                'message': 'Audit complete.',
                'report': report.model_dump(mode='json'),
            },
        )
    except SSRFValidationError as exc:
        await repo.update_scan(
            scan_id,
            {
                'status': 'failed',
                'error': str(exc),
                'message': 'URL blocked by security policy.',
            },
        )
    except Exception as exc:
        logger.exception('Audit %s failed: %s', scan_id, exc)
        await repo.update_scan(
            scan_id,
            {
                'status': 'failed',
                'error': str(exc),
                'message': 'Audit failed while inspecting target URL.',
            },
        )
