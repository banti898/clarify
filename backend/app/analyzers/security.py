import ssl
import socket
from datetime import datetime, timezone
from typing import List, Optional
from urllib.parse import urlparse

from app.models.schemas import AuditFinding
from app.services.crawler import CrawlResult


def _get_ssl_days_remaining(hostname: str, port: int = 443) -> Optional[int]:
    try:
        ctx = ssl.create_default_context()
        with socket.create_connection((hostname, port), timeout=5) as sock:
            with ctx.wrap_socket(sock, server_hostname=hostname) as ssock:
                cert = ssock.getpeercert()
                not_after = cert.get('notAfter')
                if not not_after:
                    return None
                expires = datetime.strptime(not_after, '%b %d %H:%M:%S %Y %Z').replace(tzinfo=timezone.utc)
                return (expires - datetime.now(timezone.utc)).days
    except Exception:
        return None


def analyze_security(crawl: CrawlResult) -> List[AuditFinding]:
    findings: List[AuditFinding] = []
    homepage = crawl.pages[0] if crawl.pages else None
    if not homepage:
        return findings

    parsed = urlparse(crawl.final_url)
    headers = homepage.headers
    is_https = parsed.scheme == 'https'

    # 1. HTTPS Enforcement
    findings.append(
        AuditFinding(
            id='sec_https',
            title='HTTPS Encryption',
            category='Security',
            status='Pass' if is_https else 'Fail',
            priority='Low' if is_https else 'Critical',
            summary='Site serves traffic over encrypted HTTPS.' if is_https else 'Site is served over unencrypted HTTP.',
            measured_value=parsed.scheme.upper(),
            explanation='HTTPS protects user privacy, prevents MITM tampering, and is required for modern browser APIs.',
            recommendation=None if is_https else 'Provision a TLS certificate and serve all routes exclusively over HTTPS.',
            tier='pro',
        )
    )

    # 2. HTTP -> HTTPS Redirect
    if crawl.http_redirects_to_https is True:
        findings.append(
            AuditFinding(
                id='sec_http_redirect',
                title='HTTP to HTTPS Redirect',
                category='Security',
                status='Pass',
                priority='Low',
                summary='Insecure HTTP requests cleanly redirect to HTTPS.',
                measured_value='Redirects to HTTPS',
                explanation='Automatic HTTP->HTTPS redirection ensures typed links upgrade securely.',
                tier='pro',
            )
        )
    elif crawl.http_redirects_to_https is False:
        findings.append(
            AuditFinding(
                id='sec_http_redirect',
                title='HTTP to HTTPS Redirect',
                category='Security',
                status='Warning',
                priority='High',
                summary='HTTP endpoint does not redirect directly to HTTPS.',
                measured_value='No HTTPS redirect',
                explanation='Visitors entering http:// may stay on an unencrypted connection.',
                recommendation='Configure a permanent 301 redirect from port 80 (HTTP) to port 443 (HTTPS).',
                tier='pro',
            )
        )

    # 3. SSL Certificate Expiry
    if is_https and parsed.hostname:
        days = _get_ssl_days_remaining(parsed.hostname, parsed.port or 443)
        if days is None:
            findings.append(
                AuditFinding(
                    id='sec_ssl_cert',
                    title='SSL Certificate Validity',
                    category='Security',
                    status='Not Tested',
                    priority='Low',
                    summary='Could not inspect TLS certificate expiry metadata.',
                    measured_value='Not Tested',
                    explanation='Direct TLS socket probe was inconclusive.',
                    tier='pro',
                )
            )
        elif days > 14:
            findings.append(
                AuditFinding(
                    id='sec_ssl_cert',
                    title='SSL Certificate Validity',
                    category='Security',
                    status='Pass',
                    priority='Low',
                    summary=f'Valid TLS certificate ({days} days remaining).',
                    measured_value=f'{days} days left',
                    explanation='TLS certificate is valid with healthy renewal headroom.',
                    tier='pro',
                )
            )
        else:
            findings.append(
                AuditFinding(
                    id='sec_ssl_cert',
                    title='SSL Certificate Validity',
                    category='Security',
                    status='Fail' if days <= 0 else 'Warning',
                    priority='Critical' if days <= 0 else 'High',
                    summary=f'SSL certificate expires in {days} day(s).',
                    measured_value=f'{days} days left',
                    explanation='Expired or nearly-expired certificates trigger browser security warnings.',
                    recommendation='Renew your TLS certificate and enable automated renewal.',
                    tier='pro',
                )
            )

    # 4. Security Response Headers
    header_checks = [
        (
            'sec_hsts',
            'Strict-Transport-Security (HSTS)',
            'strict-transport-security',
            'High',
            'Enforces HTTPS connections in browsers and prevents protocol downgrade attacks.',
            'Strict-Transport-Security: max-age=31536000; includeSubDomains',
        ),
        (
            'sec_csp',
            'Content-Security-Policy (CSP)',
            'content-security-policy',
            'High',
            'Restricts trusted script and resource origins to mitigate XSS attacks.',
            "Content-Security-Policy: default-src 'self';",
        ),
        (
            'sec_x_content',
            'X-Content-Type-Options',
            'x-content-type-options',
            'Medium',
            'Prevents browsers from MIME-sniffing responses away from declared content types.',
            'X-Content-Type-Options: nosniff',
        ),
        (
            'sec_frame',
            'Clickjacking Protection (X-Frame-Options)',
            'x-frame-options',
            'Medium',
            'Protects pages from unauthorized iframe embedding (clickjacking).',
            'X-Frame-Options: DENY',
        ),
        (
            'sec_referrer',
            'Referrer-Policy Header',
            'referrer-policy',
            'Low',
            'Controls how much referrer URL information is shared across external requests.',
            'Referrer-Policy: strict-origin-when-cross-origin',
        ),
    ]

    for fid, title, key, pri, expl, example in header_checks:
        val = headers.get(key)
        if fid == 'sec_frame' and not val and 'frame-ancestors' in headers.get('content-security-policy', ''):
            val = 'CSP frame-ancestors'

        if val:
            findings.append(
                AuditFinding(
                    id=fid,
                    title=title,
                    category='Security',
                    status='Pass',
                    priority='Low',
                    summary=f'{title} header configured.',
                    measured_value=val[:90],
                    explanation=expl,
                    tier='pro',
                )
            )
        else:
            findings.append(
                AuditFinding(
                    id=fid,
                    title=title,
                    category='Security',
                    status='Warning',
                    priority=pri,
                    summary=f'{title} header is missing.',
                    measured_value='Missing',
                    explanation=expl,
                    recommendation=f'Add the `{example.split(":")[0]}` HTTP response header on your server or CDN.',
                    code_example=example,
                    tier='pro',
                )
            )

    return findings
