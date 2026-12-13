import asyncio
import base64
from dataclasses import dataclass
import logging
import sys
from typing import Optional
from playwright.async_api import async_playwright

from app.models.schemas import BrowserTelemetry
from app.security.ssrf import validate_public_url, SSRFValidationError

logger = logging.getLogger(__name__)


@dataclass
class BrowserAuditPackage:
    telemetry: BrowserTelemetry
    rendered_html: Optional[str] = None
    final_url: Optional[str] = None


async def _launch_browser_async(playwright_instance):
    launch_args = ['--no-sandbox', '--disable-dev-shm-usage']
    for attempt_kwargs in (
        {'headless': True, 'args': launch_args},
        {'headless': True, 'channel': 'chrome', 'args': launch_args},
        {'headless': True, 'channel': 'msedge', 'args': launch_args},
    ):
        try:
            return await playwright_instance.chromium.launch(**attempt_kwargs)
        except Exception:
            continue
    raise RuntimeError('No Chromium/Chrome/Edge browser executable available for Playwright.')


async def _run_async_browser_audit(url: str, timeout_ms: int) -> BrowserAuditPackage:
    async with async_playwright() as p:
        browser = await _launch_browser_async(p)
        try:
            context = await browser.new_context(viewport={'width': 1366, 'height': 768})
            page = await context.new_page()

            await page.add_init_script(
                """
                window.__clarifyPerf = { lcp: null, cls: 0 };
                try {
                  new PerformanceObserver((list) => {
                    const entries = list.getEntries();
                    if (entries.length) {
                      window.__clarifyPerf.lcp = entries[entries.length - 1].startTime;
                    }
                  }).observe({ type: 'largest-contentful-paint', buffered: true });
                } catch (e) {}
                try {
                  new PerformanceObserver((list) => {
                    for (const entry of list.getEntries()) {
                      if (!entry.hadRecentInput) {
                        window.__clarifyPerf.cls += entry.value;
                      }
                    }
                  }).observe({ type: 'layout-shift', buffered: true });
                } catch (e) {}
                """
            )

            console_errors = 0
            request_count = 0
            transfer_bytes = 0

            def _on_console(msg):
                nonlocal console_errors
                if msg.type == 'error':
                    console_errors += 1

            def _on_pageerror(_err):
                nonlocal console_errors
                console_errors += 1

            def _on_response(resp):
                nonlocal request_count, transfer_bytes
                request_count += 1
                try:
                    cl = resp.headers.get('content-length')
                    if cl and cl.isdigit():
                        transfer_bytes += int(cl)
                except Exception:
                    pass

            page.on('console', _on_console)
            page.on('pageerror', _on_pageerror)
            page.on('response', _on_response)

            # Retry once on transient network timeout; validate final URL for SSRF safety
            try:
                await page.goto(url, wait_until='domcontentloaded', timeout=timeout_ms)
            except Exception:
                await page.goto(url, wait_until='domcontentloaded', timeout=timeout_ms)

            validate_public_url(page.url)

            try:
                await page.wait_for_load_state('load', timeout=min(7000, timeout_ms))
            except Exception:
                pass

            # Allow buffered LCP / layout-shift observers to flush
            await page.wait_for_timeout(1200)

            rendered_html = await page.content()
            final_page_url = page.url

            metrics = await page.evaluate(
                """
                () => {
                  const nav = performance.getEntriesByType('navigation')[0];
                  const paints = performance.getEntriesByType('paint');
                  const fcpEntry = paints.find((e) => e.name === 'first-contentful-paint');
                  const resources = performance.getEntriesByType('resource');

                  let resourceTransfer = 0;
                  for (const r of resources) {
                    if (typeof r.transferSize === 'number' && r.transferSize > 0) {
                      resourceTransfer += r.transferSize;
                    }
                  }
                  if (nav && typeof nav.transferSize === 'number') {
                    resourceTransfer += nav.transferSize;
                  }

                  function parseRgb(str) {
                    const m = str && str.match(/rgba?\\((\\d+),\\s*(\\d+),\\s*(\\d+)(?:,\\s*([\\d.]+))?\\)/);
                    if (!m) return null;
                    return { r: +m[1], g: +m[2], b: +m[3], a: m[4] !== undefined ? +m[4] : 1 };
                  }
                  function relLum(c) {
                    const toLin = (v) => {
                      v /= 255;
                      return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
                    };
                    return 0.2126 * toLin(c.r) + 0.7152 * toLin(c.g) + 0.0722 * toLin(c.b);
                  }
                  function contrast(c1, c2) {
                    const l1 = relLum(c1);
                    const l2 = relLum(c2);
                    return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
                  }

                  let contrastIssues = 0;
                  const textNodes = document.querySelectorAll('p, a, button, h1, h2, h3, label, span');
                  const limit = Math.min(textNodes.length, 80);
                  for (let i = 0; i < limit; i++) {
                    const el = textNodes[i];
                    if (!el.innerText || !el.innerText.trim()) continue;
                    const rect = el.getBoundingClientRect();
                    if (rect.width <= 2 || rect.height <= 2) continue;
                    const cs = getComputedStyle(el);
                    if (cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity) === 0) continue;

                    const fg = parseRgb(cs.color);
                    if (!fg) continue;

                    const cx = Math.min(window.innerWidth - 1, Math.max(0, rect.left + rect.width / 2));
                    const cy = Math.min(window.innerHeight - 1, Math.max(0, rect.top + rect.height / 2));
                    const stack = (rect.top >= 0 && rect.top < window.innerHeight)
                      ? document.elementsFromPoint(cx, cy)
                      : [];

                    let bg = null;
                    let indeterminate = false;
                    const checkList = stack.length ? stack : [el];

                    for (const node of checkList) {
                      if (node.tagName === 'IMG' || node.tagName === 'VIDEO' || node.tagName === 'CANVAS' || node.tagName === 'SVG') {
                        indeterminate = true;
                        break;
                      }
                      const ncs = getComputedStyle(node);
                      if (ncs.backgroundImage && ncs.backgroundImage !== 'none') {
                        indeterminate = true;
                        break;
                      }
                      const parsed = parseRgb(ncs.backgroundColor);
                      if (parsed && parsed.a >= 0.85) {
                        bg = parsed;
                        break;
                      }
                    }

                    if (!bg && !indeterminate) {
                      let cur = el;
                      while (cur) {
                        const pcs = getComputedStyle(cur);
                        if (pcs.backgroundImage && pcs.backgroundImage !== 'none') {
                          indeterminate = true;
                          break;
                        }
                        if (pcs.position === 'fixed' || pcs.position === 'sticky' || pcs.position === 'absolute') {
                          const pbg = parseRgb(pcs.backgroundColor);
                          if (!pbg || pbg.a < 0.85) {
                            indeterminate = true;
                            break;
                          }
                        }
                        const pbg = parseRgb(pcs.backgroundColor);
                        if (pbg && pbg.a >= 0.85) {
                          bg = pbg;
                          break;
                        }
                        cur = cur.parentElement;
                      }
                    }

                    if (indeterminate || !bg) continue;
                    const ratio = contrast(fg, bg);
                    const fontSize = parseFloat(cs.fontSize) || 16;
                    const minRatio = fontSize >= 18 ? 3.0 : 4.5;
                    if (ratio < minRatio) contrastIssues++;
                  }

                  const dcl = nav && nav.domContentLoadedEventEnd > 0
                    ? Math.max(0, nav.domContentLoadedEventEnd - nav.startTime)
                    : null;
                  const loadEv = nav && nav.loadEventEnd > 0
                    ? Math.max(0, nav.loadEventEnd - nav.startTime)
                    : dcl;
                  const fcpVal = fcpEntry ? fcpEntry.startTime : dcl;
                  const lcpVal = (window.__clarifyPerf && window.__clarifyPerf.lcp !== null)
                    ? window.__clarifyPerf.lcp
                    : fcpVal;

                  return {
                    ttfb: nav ? Math.max(0, nav.responseStart - nav.requestStart) : null,
                    domContentLoaded: dcl,
                    loadTime: loadEv,
                    fcp: fcpVal,
                    lcp: lcpVal,
                    cls: window.__clarifyPerf ? window.__clarifyPerf.cls : 0,
                    resourceCount: resources.length + 1,
                    resourceTransferBytes: resourceTransfer,
                    contrastIssues,
                  };
                }
                """
            )

            total_bytes = max(transfer_bytes, int(metrics.get('resourceTransferBytes') or 0))
            total_reqs = max(request_count, int(metrics.get('resourceCount') or 0))

            screenshot_data_url: Optional[str] = None
            try:
                shot_bytes = await page.screenshot(type='jpeg', quality=60)
                screenshot_data_url = f"data:image/jpeg;base64,{base64.b64encode(shot_bytes).decode('ascii')}"
            except Exception:
                screenshot_data_url = None

            telemetry = BrowserTelemetry(
                tested=True,
                ttfb_ms=round(metrics['ttfb'], 1) if metrics.get('ttfb') is not None else None,
                fcp_ms=round(metrics['fcp'], 1) if metrics.get('fcp') is not None else None,
                lcp_ms=round(metrics['lcp'], 1) if metrics.get('lcp') is not None else None,
                cls=round(float(metrics.get('cls') or 0.0), 3),
                load_time_ms=round(metrics['loadTime'], 1) if metrics.get('loadTime') is not None else None,
                dom_content_loaded_ms=(
                    round(metrics['domContentLoaded'], 1)
                    if metrics.get('domContentLoaded') is not None
                    else None
                ),
                total_requests=total_reqs,
                transfer_kb=round(total_bytes / 1024.0, 1) if total_bytes else None,
                console_errors=console_errors,
                contrast_violations=int(metrics.get('contrastIssues') or 0),
                screenshot_data_url=screenshot_data_url,
            )
            return BrowserAuditPackage(
                telemetry=telemetry,
                rendered_html=rendered_html,
                final_url=final_page_url,
            )
        finally:
            await browser.close()


def _run_in_proactor_thread(url: str, timeout_ms: int) -> BrowserAuditPackage:
    """
    Runs Playwright on an explicit ProactorEventLoop in a worker thread on Windows,
    preventing NotImplementedError when Uvicorn `--reload` uses SelectorEventLoop.
    """
    loop = asyncio.ProactorEventLoop() if sys.platform == 'win32' else asyncio.new_event_loop()
    asyncio.set_event_loop(loop)
    try:
        return loop.run_until_complete(_run_async_browser_audit(url, timeout_ms))
    finally:
        loop.close()


async def run_headless_browser_audit(url: str, timeout_ms: int = 22000) -> BrowserAuditPackage:
    """
    Executes a real headless Chromium pass via Playwright to capture TTFB, FCP, LCP, CLS,
    Load time, requests, console errors, contrast, and live rendered HTML.
    """
    try:
        validate_public_url(url)
    except SSRFValidationError as exc:
        return BrowserAuditPackage(telemetry=BrowserTelemetry(tested=False, error=str(exc)))

    try:
        return await asyncio.to_thread(_run_in_proactor_thread, url, timeout_ms)
    except Exception as exc:
        logger.warning('Headless browser audit unavailable or timed out for %s: %s', url, exc)
        return BrowserAuditPackage(telemetry=BrowserTelemetry(tested=False, error=str(exc)))
