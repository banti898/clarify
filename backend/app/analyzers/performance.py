import math
from typing import List
from bs4 import BeautifulSoup

from app.models.schemas import AuditFinding, BrowserTelemetry
from app.services.crawler import CrawlResult


def _log_normal_score(value: float, p10: float, median: float) -> float:
    """
    Approximates Lighthouse's continuous log-normal scoring curve (0–100)
    where `p10` corresponds to score ~90 and `median` corresponds to score 50.
    """
    if value <= 0:
        return 100.0
    mu = math.log(median)
    # Derive sigma from p10 quantile (~1.28155 std deviations below mu)
    sigma = max(0.05, abs(mu - math.log(p10)) / 1.28155)
    z = (math.log(value) - mu) / sigma
    # Standard normal survival function 1 - Phi(z) = 0.5 * erfc(z / sqrt(2))
    raw = 0.5 * math.erfc(z / math.sqrt(2.0)) * 100.0
    return round(max(0.0, min(100.0, raw)), 1)


def analyze_performance(
    crawl: CrawlResult,
    browser: BrowserTelemetry,
    rendered_html: str | None = None,
) -> List[AuditFinding]:
    findings: List[AuditFinding] = []
    homepage = crawl.pages[0] if crawl.pages else None
    if not homepage:
        return findings

    # 1. Server Response Time / TTFB (use browser nav timing when available; cold HTTPX includes DNS+TLS)
    has_browser_ttfb = browser.tested and browser.ttfb_ms is not None
    ttfb = browser.ttfb_ms if has_browser_ttfb else homepage.response_time_ms
    ttfb_score = _log_normal_score(
        ttfb,
        p10=400.0 if has_browser_ttfb else 800.0,
        median=1200.0 if has_browser_ttfb else 2200.0,
    )
    ttfb_status = 'Pass' if ttfb <= (600 if has_browser_ttfb else 1200) else 'Warning' if ttfb <= (1200 if has_browser_ttfb else 2400) else 'Fail'
    ttfb_pri = 'Low' if ttfb_status == 'Pass' else 'Medium' if ttfb_status == 'Warning' else 'High'
    findings.append(
        AuditFinding(
            id='perf_ttfb',
            title='Server Response Latency (TTFB)',
            category='Performance',
            status=ttfb_status,
            priority=ttfb_pri,
            summary=f'Server Time to First Byte measured at {ttfb:.0f} ms.',
            measured_value=f'{ttfb:.0f} ms',
            explanation='Time to First Byte reflects CDN/edge caching and backend response efficiency.',
            recommendation=None if ttfb_status == 'Pass' else 'Enable edge caching, CDN HTML caching, or optimize server-side queries.',
            tier='free',
            score=ttfb_score,
        )
    )

    # 2. First Contentful Paint (FCP - Headless Browser)
    if browser.tested and browser.fcp_ms is not None:
        fcp = browser.fcp_ms
        fcp_score = _log_normal_score(fcp, p10=1800.0, median=3000.0)
        status = 'Pass' if fcp <= 1800 else 'Warning' if fcp <= 3000 else 'Fail'
        priority = 'Low' if status == 'Pass' else 'Medium' if status == 'Warning' else 'High'
        findings.append(
            AuditFinding(
                id='perf_fcp',
                title='First Contentful Paint (FCP)',
                category='Performance',
                status=status,
                priority=priority,
                summary=f'First paint measured at {fcp:.0f} ms in headless browser.',
                measured_value=f'{fcp:.0f} ms',
                explanation='FCP measures when the browser renders the first visible text or image.',
                recommendation=None if status == 'Pass' else 'Inline critical CSS and defer non-essential head scripts to speed up first paint.',
                tier='free',
                score=fcp_score,
            )
        )
    else:
        findings.append(
            AuditFinding(
                id='perf_fcp',
                title='First Contentful Paint (FCP)',
                category='Performance',
                status='Not Tested',
                priority='Low',
                summary='Headless browser FCP measurement was unavailable for this scan.',
                measured_value='Not Tested',
                explanation='Unmeasured browser metrics are never penalized in your score.',
                tier='free',
            )
        )

    # 3. Largest Contentful Paint (LCP - Headless Browser)
    if browser.tested and browser.lcp_ms is not None:
        lcp = browser.lcp_ms
        lcp_score = _log_normal_score(lcp, p10=2500.0, median=4000.0)
        status = 'Pass' if lcp <= 2500 else 'Warning' if lcp <= 4000 else 'Fail'
        priority = 'Low' if status == 'Pass' else 'High' if status == 'Warning' else 'Critical'
        findings.append(
            AuditFinding(
                id='perf_lcp',
                title='Largest Contentful Paint (LCP)',
                category='Performance',
                status=status,
                priority=priority,
                summary=f'Hero LCP rendered at {lcp:.0f} ms.',
                measured_value=f'{lcp:.0f} ms',
                explanation='Core Web Vitals targets LCP <= 2,500 ms for optimal perceived load speed.',
                recommendation=None if status == 'Pass' else 'Preload the hero image/font, serve WebP/AVIF, and eliminate render-blocking CSS.',
                code_example='<link rel="preload" as="image" href="/hero.webp" fetchpriority="high" />' if status != 'Pass' else None,
                tier='free',
                score=lcp_score,
            )
        )
    else:
        findings.append(
            AuditFinding(
                id='perf_lcp',
                title='Largest Contentful Paint (LCP)',
                category='Performance',
                status='Not Tested',
                priority='Low',
                summary='Headless browser LCP measurement was unavailable.',
                measured_value='Not Tested',
                explanation='Unmeasured browser metrics are excluded from scoring.',
                tier='free',
            )
        )

    # 4. Cumulative Layout Shift (CLS - Headless Browser)
    if browser.tested and browser.cls is not None:
        cls_val = browser.cls
        cls_score = 100.0 if cls_val <= 0.05 else _log_normal_score(cls_val, p10=0.10, median=0.25)
        status = 'Pass' if cls_val <= 0.10 else 'Warning' if cls_val <= 0.25 else 'Fail'
        priority = 'Low' if status == 'Pass' else 'Medium' if status == 'Warning' else 'High'
        findings.append(
            AuditFinding(
                id='perf_cls',
                title='Cumulative Layout Shift (CLS)',
                category='Performance',
                status=status,
                priority=priority,
                summary=f'Visual stability CLS score: {cls_val:.3f}.',
                measured_value=f'{cls_val:.3f}',
                explanation='CLS tracks unexpected layout jumps during page load (target <= 0.10).',
                recommendation=None if status == 'Pass' else 'Specify explicit width/height on images and reserve space for dynamic banners.',
                tier='free',
                score=cls_score,
            )
        )
    else:
        findings.append(
            AuditFinding(
                id='perf_cls',
                title='Cumulative Layout Shift (CLS)',
                category='Performance',
                status='Not Tested',
                priority='Low',
                summary='Headless CLS measurement unavailable.',
                measured_value='Not Tested',
                explanation='Unmeasured browser metrics are excluded from scoring.',
                tier='free',
            )
        )

    # 5. Full Page Load Time, TBT & Speed Index (Headless / Lighthouse Browser)
    if browser.tested and browser.tbt_ms is not None:
        tbt_ms = browser.tbt_ms
        tbt_score = _log_normal_score(tbt_ms, p10=200.0, median=600.0)
        status = 'Pass' if tbt_ms <= 200 else 'Warning' if tbt_ms <= 600 else 'Fail'
        priority = 'Low' if status == 'Pass' else 'High' if status == 'Warning' else 'Critical'
        findings.append(
            AuditFinding(
                id='perf_tbt',
                title='Total Blocking Time (TBT)',
                category='Performance',
                status=status,
                priority=priority,
                summary=f'Main-thread Total Blocking Time measured at {tbt_ms:.0f} ms.',
                measured_value=f'{tbt_ms:.0f} ms',
                explanation='TBT accounts for 30% of Lighthouse Performance by measuring main-thread JavaScript blocking.',
                recommendation=None if status == 'Pass' else 'Break up long JavaScript tasks, defer third-party scripts, and reduce main-thread hydration work.',
                tier='free',
                score=tbt_score,
            )
        )

    if browser.tested and browser.speed_index_ms is not None:
        si_ms = browser.speed_index_ms
        si_score = _log_normal_score(si_ms, p10=1300.0, median=2300.0)
        status = 'Pass' if si_ms <= 1300 else 'Warning' if si_ms <= 2300 else 'Fail'
        priority = 'Low' if status == 'Pass' else 'Medium' if status == 'Warning' else 'High'
        findings.append(
            AuditFinding(
                id='perf_speed_index',
                title='Speed Index (SI)',
                category='Performance',
                status=status,
                priority=priority,
                summary=f'Visual above-the-fold Speed Index reached {si_ms:.0f} ms.',
                measured_value=f'{si_ms:.0f} ms',
                explanation='Speed Index measures how quickly visual contents populate above the fold.',
                recommendation=None if status == 'Pass' else 'Eliminate render-blocking CSS/JS and prioritize visible hero rendering.',
                tier='free',
                score=si_score,
            )
        )

    if browser.tested and browser.load_time_ms is not None:
        load_ms = browser.load_time_ms
        load_score = _log_normal_score(load_ms, p10=3000.0, median=5500.0)
        status = 'Pass' if load_ms <= 3000 else 'Warning' if load_ms <= 6000 else 'Fail'
        priority = 'Low' if status == 'Pass' else 'Medium' if status == 'Warning' else 'High'
        findings.append(
            AuditFinding(
                id='perf_load_time',
                title='Full Page Load Time',
                category='Performance',
                status=status,
                priority=priority,
                summary=f'Initial page load completed in {load_ms:.0f} ms.',
                measured_value=f'{load_ms:.0f} ms',
                explanation='Measures initial document & critical asset loading in headless Chromium.',
                recommendation=None if status == 'Pass' else 'Lazy-load below-the-fold media and split large JS bundles.',
                tier='free',
                score=load_score,
            )
        )

    # 6. HTML Wire Payload Size (Use compressed wire_bytes, not inflated uncompressed hydration text)
    wire_kb = (homepage.wire_bytes or homepage.content_bytes) / 1024.0
    if wire_kb <= 180:
        findings.append(
            AuditFinding(
                id='perf_html_size',
                title='HTML Wire Payload Size',
                category='Performance',
                status='Pass',
                priority='Low',
                summary=f'Efficient HTML transfer size ({wire_kb:.1f} KB on the wire).',
                measured_value=f'{wire_kb:.1f} KB',
                explanation='Keeping compressed HTML transfer compact accelerates initial parsing.',
                tier='free',
                score=100.0,
            )
        )
    elif wire_kb <= 400:
        findings.append(
            AuditFinding(
                id='perf_html_size',
                title='HTML Wire Payload Size',
                category='Performance',
                status='Warning',
                priority='Medium',
                summary=f'Elevated HTML wire size ({wire_kb:.1f} KB).',
                measured_value=f'{wire_kb:.1f} KB',
                explanation='Larger HTML documents increase network download and DOM parsing latency.',
                recommendation='Trim excessive inline data payloads and enable HTML minification.',
                tier='free',
                score=72.0,
            )
        )
    else:
        findings.append(
            AuditFinding(
                id='perf_html_size',
                title='HTML Wire Payload Size',
                category='Performance',
                status='Fail',
                priority='High',
                summary=f'Heavy HTML wire payload ({wire_kb:.1f} KB).',
                measured_value=f'{wire_kb:.1f} KB',
                explanation='HTML wire transfer exceeds 400 KB, slowing initial parse on mobile networks.',
                recommendation='Paginate large lists, strip inline base64 assets, and externalize scripts/styles.',
                tier='free',
                score=35.0,
            )
        )

    # 7. Compression
    encoding = homepage.headers.get('content-encoding', '').lower()
    if any(alg in encoding for alg in ('br', 'gzip', 'zstd')):
        findings.append(
            AuditFinding(
                id='perf_compression',
                title='HTTP Text Compression',
                category='Performance',
                status='Pass',
                priority='Low',
                summary=f'Response compressed with {encoding}.',
                measured_value=encoding,
                explanation='Brotli or Gzip compression substantially shrinks HTML, CSS, and JS wire size.',
                tier='free',
                score=100.0,
            )
        )
    else:
        findings.append(
            AuditFinding(
                id='perf_compression',
                title='HTTP Text Compression',
                category='Performance',
                status='Warning',
                priority='Medium',
                summary='No Brotli/Gzip Content-Encoding header detected.',
                measured_value=encoding or 'Uncompressed',
                explanation='Serving uncompressed text assets increases transfer latency on cellular connections.',
                recommendation='Enable Brotli (`br`) or Gzip compression on your reverse proxy or CDN.',
                tier='free',
                score=60.0,
            )
        )

    # 8. Render-Blocking Head Scripts
    html_src = rendered_html or homepage.html
    if html_src:
        soup = BeautifulSoup(html_src, 'lxml')
        head = soup.find('head')
        blocking = []
        if head:
            for sc in head.find_all('script', src=True):
                if not sc.has_attr('defer') and not sc.has_attr('async') and sc.get('type') != 'module':
                    blocking.append(sc.get('src', ''))
        if not blocking:
            findings.append(
                AuditFinding(
                    id='perf_render_blocking',
                    title='Render-Blocking Scripts',
                    category='Performance',
                    status='Pass',
                    priority='Low',
                    summary='No synchronous render-blocking <script> tags in <head>.',
                    measured_value='0 blocking scripts',
                    explanation='Scripts use defer, async, module loading, or sit outside <head>.',
                    tier='free',
                    score=100.0,
                )
            )
        else:
            findings.append(
                AuditFinding(
                    id='perf_render_blocking',
                    title='Render-Blocking Scripts',
                    category='Performance',
                    status='Warning',
                    priority='Low',
                    summary=f'{len(blocking)} synchronous <script> tag(s) detected in <head>.',
                    measured_value=f'{len(blocking)} blocking script(s)',
                    explanation='Synchronous head scripts pause HTML parsing until downloaded and executed.',
                    recommendation='Add defer or async attributes to non-critical head scripts.',
                    code_example='<script src="/app.js" defer></script>',
                    tier='free',
                    score=80.0,
                )
            )

    # 9. Browser Network Weight & Runtime Errors
    if browser.tested:
        reqs = browser.total_requests or 0
        tx_kb = browser.transfer_kb or 0.0
        if reqs <= 60 and tx_kb <= 3072:
            asset_status, asset_pri, asset_score = 'Pass', 'Low', 95.0
        elif reqs <= 110 and tx_kb <= 6144:
            asset_status, asset_pri, asset_score = 'Warning', 'Low', 80.0
        else:
            asset_status, asset_pri, asset_score = 'Fail', 'Medium', 50.0

        findings.append(
            AuditFinding(
                id='perf_assets',
                title='Network Requests & Transfer Weight',
                category='Performance',
                status=asset_status,
                priority=asset_pri,
                summary=f'{reqs} requests totaling {tx_kb:.1f} KB transferred.',
                measured_value=f'{reqs} reqs / {tx_kb:.1f} KB',
                explanation='Keeping total page requests and payload lean improves mobile loading.',
                recommendation=None if asset_status == 'Pass' else 'Compress hero media/video, lazy-load below-the-fold assets, and cache static bundles.',
                tier='free',
                score=asset_score,
            )
        )

        err_cnt = browser.console_errors
        err_status = 'Pass' if err_cnt == 0 else 'Warning' if err_cnt <= 2 else 'Fail'
        err_pri = 'Low' if err_cnt == 0 else 'Medium' if err_cnt <= 2 else 'High'
        findings.append(
            AuditFinding(
                id='perf_console_errors',
                title='Browser Runtime Console Errors',
                category='Performance',
                status=err_status,
                priority=err_pri,
                summary=f'{err_cnt} console/uncaught JS error(s) observed during page load.',
                measured_value=f'{err_cnt} errors',
                explanation='Uncaught JavaScript exceptions can break interactive UI flows and waste CPU.',
                recommendation=None if err_cnt == 0 else 'Inspect browser DevTools console logs and fix failing runtime scripts or missing resources.',
                tier='free',
                score=100.0 if err_cnt == 0 else 70.0 if err_cnt <= 2 else 30.0,
            )
        )

    return findings
