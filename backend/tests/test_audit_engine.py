from datetime import datetime, timezone
import pytest
from fastapi.testclient import TestClient

from app.analyzers.accessibility import analyze_accessibility
from app.analyzers.performance import analyze_performance
from app.analyzers.seo import analyze_seo
from app.main import app, repo
from app.models.schemas import (
    AuditFinding,
    AuditReportResponse,
    BrowserTelemetry,
    CategoryScores,
    RecommendationsBlock,
    ReportSummary,
)
from app.security.ssrf import SSRFValidationError, validate_public_url
from app.services.crawler import CrawlResult, CrawledPage
from app.services.pagespeed_audit import parse_pagespeed_payload
from app.services.pdf_exporter import generate_audit_pdf
from app.services.recommender import build_rule_based_recommendations
from app.services.scoring import compute_scores_and_summary


def test_ssrf_blocks_localhost_and_private_ips():
    for bad in [
        'http://localhost:8000',
        'http://127.0.0.1/admin',
        'http://169.254.169.254/latest/meta-data',
        'http://10.0.0.1',
        'ftp://example.com',
    ]:
        with pytest.raises(SSRFValidationError):
            validate_public_url(bad)


def test_seo_and_performance_rule_analyzers():
    html = """
    <html lang="en">
      <head>
        <title>Clarify Website Intelligence Platform Test</title>
        <meta name="description" content="Complete rule-based SEO and headless browser performance diagnostics for modern websites." />
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        <meta property="og:title" content="Clarify" />
        <link rel="canonical" href="https://example.com/" />
        <script src="/app.js" defer></script>
      </head>
      <body>
        <main><h1>Clarify Audit</h1><img src="/a.png" alt="Dashboard" /></main>
      </body>
    </html>
    """
    crawl = CrawlResult(
        start_url='https://example.com/',
        final_url='https://example.com/',
        pages=[
            CrawledPage(
                url='https://example.com/',
                final_url='https://example.com/',
                status_code=200,
                response_time_ms=180.0,
                content_bytes=len(html.encode()),
                wire_bytes=len(html.encode()),
                headers={'content-encoding': 'br'},
                html=html,
            )
        ],
        robots_status=200,
        robots_text='User-agent: *\nAllow: /',
        sitemap_status=200,
        sitemap_text='<urlset></urlset>',
    )
    browser = BrowserTelemetry(
        tested=True,
        ttfb_ms=140.0,
        fcp_ms=720.0,
        lcp_ms=1350.0,
        cls=0.02,
        load_time_ms=1600.0,
        total_requests=18,
        transfer_kb=420.0,
        console_errors=0,
    )
    seo_findings = analyze_seo(crawl)
    perf_findings = analyze_performance(crawl, browser)
    all_findings = seo_findings + perf_findings
    scores, summary = compute_scores_and_summary(all_findings)
    recs = build_rule_based_recommendations('https://example.com/', scores, summary, all_findings)

    assert scores.seo == 100.0
    assert scores.performance >= 98.0
    assert summary.total_issues == 0
    assert recs.source == 'rule_based'


def test_scoring_excludes_not_tested_and_not_applicable():
    findings = [
        AuditFinding(
            id='seo_1',
            title='Title',
            category='SEO',
            status='Pass',
            priority='Low',
            summary='ok',
            explanation='ok',
        ),
        AuditFinding(
            id='seo_2',
            title='Img Alt',
            category='SEO',
            status='Not Applicable',
            priority='Low',
            summary='n/a',
            explanation='n/a',
        ),
        AuditFinding(
            id='perf_1',
            title='LCP',
            category='Performance',
            status='Not Tested',
            priority='Low',
            summary='skip',
            explanation='skip',
        ),
        AuditFinding(
            id='perf_2',
            title='TTFB',
            category='Performance',
            status='Fail',
            priority='High',
            summary='slow',
            explanation='slow',
        ),
    ]
    scores, summary = compute_scores_and_summary(findings)
    assert scores.seo == 100.0
    assert scores.performance == 0.0
    assert summary.checks_completed == 2
    assert summary.passed_checks == 1
    assert summary.total_issues == 1


def test_pdf_exporter_outputs_valid_pdf_bytes():
    report = AuditReportResponse(
        scan_id='abc123def456',
        url='https://example.com/',
        scanned_at=datetime.now(timezone.utc),
        pages_scanned=1,
        scores=CategoryScores(overall=85.0, seo=90.0, performance=80.0),
        summary=ReportSummary(checks_completed=2, total_issues=0, passed_checks=2),
        findings=[
            AuditFinding(
                id='seo_title',
                title='Document Title Tag',
                category='SEO',
                status='Pass',
                priority='Low',
                summary='Good title',
                measured_value='42 chars',
                explanation='Optimal title',
            )
        ],
        ai_recommendations=RecommendationsBlock(
            source='rule_based',
            executive_summary='Clean audit summary.',
            action_plan=[],
        ),
    )
    pdf_bytes = generate_audit_pdf(report)
    assert pdf_bytes.startswith(b'%PDF-')
    assert len(pdf_bytes) > 1000


def test_health_export_and_email_config_error():
    with TestClient(app) as client:
        res = client.get('/api/health')
        assert res.status_code == 200
        assert res.json()['status'] == 'ok'

        bad = client.post('/api/audit/scan', json={'url': 'http://127.0.0.1:8000'})
        assert bad.status_code == 400

        # Seed a completed report in repository and test PDF, JSON export, and unconfigured SMTP
        scan_id = 'testscan0001'
        report = AuditReportResponse(
            scan_id=scan_id,
            url='https://example.com/',
            scanned_at=datetime.now(timezone.utc),
            pages_scanned=1,
            scores=CategoryScores(overall=95.0, seo=100.0, performance=90.0),
            summary=ReportSummary(checks_completed=1, total_issues=0, passed_checks=1),
            findings=[],
            ai_recommendations=RecommendationsBlock(
                source='rule_based',
                executive_summary='Summary',
                action_plan=[],
            ),
        )
        repo._memory_store[scan_id] = {
            'scan_id': scan_id,
            'url': 'https://example.com/',
            'status': 'completed',
            'current_stage': 'ai_analysis',
            'pages_scanned': 1,
            'report': report.model_dump(mode='json'),
        }

        json_res = client.get(f'/api/audit/{scan_id}/export?format=json')
        assert json_res.status_code == 200
        assert json_res.json()['scan_id'] == scan_id

        pdf_res = client.get(f'/api/audit/{scan_id}/pdf')
        assert pdf_res.status_code == 200
        assert pdf_res.content.startswith(b'%PDF-')

        mail_res = client.post(f'/api/audit/{scan_id}/email', json={'recipient_email': 'user@example.com'})
        assert mail_res.status_code == 503


def test_pagespeed_payload_populates_browser_telemetry():
    sample_payload = {
        'lighthouseResult': {
            'finalDisplayedUrl': 'https://example.com/',
            'categories': {
                'performance': {'score': 0.86},
                'accessibility': {'score': 0.76},
                'seo': {'score': 0.67},
            },
            'audits': {
                'server-response-time': {'numericValue': 245.4},
                'first-contentful-paint': {'numericValue': 910.2},
                'largest-contentful-paint': {'numericValue': 1620.8},
                'cumulative-layout-shift': {'numericValue': 0.014},
                'total-blocking-time': {'numericValue': 185.0},
                'speed-index': {'numericValue': 1420.0},
                'interactive': {'numericValue': 2100.0},
                'total-byte-weight': {'numericValue': 524288},
                'network-requests': {'details': {'items': [{'url': 'a'}, {'url': 'b'}, {'url': 'c'}]}},
                'errors-in-console': {'score': 1, 'scoreDisplayMode': 'binary', 'details': {'items': []}},
                'color-contrast': {
                    'score': 0,
                    'scoreDisplayMode': 'binary',
                    'details': {'items': [{'node': {}}, {'node': {}}]},
                },
                'final-screenshot': {
                    'details': {'data': 'data:image/jpeg;base64,/9j/4AAQSkZJRg=='},
                },
            },
        }
    }
    pkg = parse_pagespeed_payload(sample_payload)
    assert pkg.telemetry.tested is True
    assert pkg.telemetry.ttfb_ms == 245.4
    assert pkg.telemetry.fcp_ms == 910.2
    assert pkg.telemetry.lcp_ms == 1620.8
    assert pkg.telemetry.cls == 0.014
    assert pkg.telemetry.tbt_ms == 185.0
    assert pkg.telemetry.speed_index_ms == 1420.0
    assert pkg.telemetry.load_time_ms == 2100.0
    assert pkg.telemetry.total_requests == 3
    assert pkg.telemetry.transfer_kb == 512.0
    assert pkg.telemetry.console_errors == 0
    assert pkg.telemetry.contrast_violations == 2
    assert pkg.telemetry.lighthouse_performance == 86.0
    assert pkg.telemetry.lighthouse_accessibility == 76.0
    assert pkg.telemetry.lighthouse_seo == 67.0
    assert pkg.telemetry.screenshot_data_url == 'data:image/jpeg;base64,/9j/4AAQSkZJRg=='

    html = '<html lang="en"><head></head><body><main><nav></nav></main></body></html>'
    crawl = CrawlResult(
        start_url='https://example.com/',
        final_url='https://example.com/',
        pages=[
            CrawledPage(
                url='https://example.com/',
                final_url='https://example.com/',
                status_code=200,
                response_time_ms=250.0,
                content_bytes=len(html),
                wire_bytes=len(html),
                headers={'content-encoding': 'gzip'},
                html=html,
            )
        ],
    )
    perf_findings = analyze_performance(crawl, pkg.telemetry)
    a11y_findings = analyze_accessibility(crawl, pkg.telemetry)
    assert all(f.status != 'Not Tested' for f in perf_findings)
    assert any(f.id == 'perf_tbt' for f in perf_findings)
    assert any(f.id == 'perf_speed_index' for f in perf_findings)
    assert any(f.id == 'a11y_contrast' and f.status == 'Warning' for f in a11y_findings)

    scores, _summary = compute_scores_and_summary(perf_findings + a11y_findings, browser=pkg.telemetry)
    assert scores.performance == 86.0
    assert scores.accessibility == 76.0
    assert scores.seo == 67.0
