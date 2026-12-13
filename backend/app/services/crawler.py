import asyncio
import time
from dataclasses import dataclass, field
from typing import Callable, Awaitable, Dict, List, Optional, Set
from urllib.parse import urljoin, urlparse, urlunparse
import httpx
from bs4 import BeautifulSoup

from app.security.ssrf import validate_public_url, SSRFValidationError

SKIP_EXTENSIONS = (
    '.png', '.jpg', '.jpeg', '.gif', '.svg', '.webp', '.ico',
    '.pdf', '.zip', '.tar', '.gz', '.mp4', '.mp3', '.woff', '.woff2',
    '.ttf', '.eot', '.css', '.js', '.json', '.xml',
)


@dataclass
class CrawledPage:
    url: str
    final_url: str
    status_code: int
    response_time_ms: float
    content_bytes: int
    wire_bytes: int
    headers: Dict[str, str]
    html: str = ''
    error: Optional[str] = None


@dataclass
class CrawlResult:
    start_url: str
    final_url: str
    pages: List[CrawledPage] = field(default_factory=list)
    robots_status: Optional[int] = None
    robots_text: str = ''
    sitemap_status: Optional[int] = None
    sitemap_text: str = ''
    http_redirects_to_https: Optional[bool] = None
    broken_internal_links: List[str] = field(default_factory=list)


def _normalize_internal_url(base_url: str, href: str, origin_netloc: str) -> Optional[str]:
    if not href or href.startswith(('#', 'mailto:', 'tel:', 'javascript:')):
        return None
    joined = urljoin(base_url, href.strip())
    parsed = urlparse(joined)
    if parsed.scheme not in ('http', 'https'):
        return None
    if parsed.netloc.lower() != origin_netloc.lower():
        return None
    if parsed.path.lower().endswith(SKIP_EXTENSIONS):
        return None
    clean_path = parsed.path or '/'
    return urlunparse((parsed.scheme, parsed.netloc.lower(), clean_path, '', parsed.query, ''))


def _looks_like_html(text: str) -> bool:
    if not text:
        return False
    sample = text[:2000].lower()
    return '<html' in sample or '<!doctype' in sample or '<head' in sample or '<body' in sample


async def _safe_fetch(
    client: httpx.AsyncClient,
    url: str,
    max_redirects: int = 4,
    extra_headers: Optional[Dict[str, str]] = None,
) -> CrawledPage:
    current = url
    start_t = time.perf_counter()

    for _ in range(max_redirects + 1):
        validate_public_url(current)
        resp = await client.get(current, follow_redirects=False, headers=extra_headers)
        if resp.is_redirect and 'location' in resp.headers:
            next_url = urljoin(current, resp.headers['location'])
            current = validate_public_url(next_url)
            continue

        elapsed_ms = (
            resp.elapsed.total_seconds() * 1000.0
            if resp.elapsed
            else (time.perf_counter() - start_t) * 1000.0
        )
        headers_lower = {k.lower(): v for k, v in resp.headers.items()}
        content_type = headers_lower.get('content-type', '')
        raw_bytes = resp.content or b''
        wire_bytes = resp.num_bytes_downloaded or len(raw_bytes)
        if 'content-length' in headers_lower and headers_lower['content-length'].isdigit():
            wire_bytes = int(headers_lower['content-length'])

        html_text = resp.text if ('html' in content_type or not content_type) else ''

        # Safety fallback if server returned compressed stream that could not be decoded
        if html_text and not _looks_like_html(html_text) and not extra_headers:
            return await _safe_fetch(
                client,
                str(resp.url),
                max_redirects=2,
                extra_headers={'Accept-Encoding': 'identity'},
            )

        return CrawledPage(
            url=url,
            final_url=str(resp.url),
            status_code=resp.status_code,
            response_time_ms=round(elapsed_ms, 2),
            content_bytes=len(raw_bytes),
            wire_bytes=wire_bytes,
            headers=headers_lower,
            html=html_text,
        )

    elapsed_ms = (time.perf_counter() - start_t) * 1000.0
    return CrawledPage(
        url=url,
        final_url=current,
        status_code=0,
        response_time_ms=round(elapsed_ms, 2),
        content_bytes=0,
        wire_bytes=0,
        headers={},
        error='Exceeded maximum redirect hops.',
    )


async def _fetch_with_retry(client: httpx.AsyncClient, url: str) -> CrawledPage:
    try:
        return await _safe_fetch(client, url)
    except (httpx.ConnectTimeout, httpx.ReadTimeout):
        await asyncio.sleep(0.35)
        return await _safe_fetch(client, url)


async def crawl_website(
    target_url: str,
    max_pages: int = 10,
    timeout_seconds: float = 15.0,
    on_page_crawled: Optional[Callable[[int], Awaitable[None]]] = None,
) -> CrawlResult:
    headers = {
        'User-Agent': (
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 '
            '(KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 ClarifyAudit/1.0'
        ),
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Encoding': 'gzip, deflate, br',
    }

    timeout = httpx.Timeout(timeout_seconds, connect=min(12.0, timeout_seconds))
    async with httpx.AsyncClient(headers=headers, timeout=timeout) as client:
        homepage = await _fetch_with_retry(client, target_url)
        result = CrawlResult(
            start_url=target_url,
            final_url=homepage.final_url,
            pages=[homepage],
        )

        if on_page_crawled:
            await on_page_crawled(1)

        if homepage.status_code >= 400 or not homepage.html:
            return result

        final_parsed = urlparse(homepage.final_url)
        origin_netloc = final_parsed.netloc
        origin_base = f'{final_parsed.scheme}://{origin_netloc}'

        soup = BeautifulSoup(homepage.html, 'lxml')
        discovered: List[str] = []
        seen: Set[str] = {
            _normalize_internal_url(homepage.final_url, homepage.final_url, origin_netloc)
            or homepage.final_url
        }

        for anchor in soup.find_all('a', href=True):
            norm = _normalize_internal_url(homepage.final_url, anchor['href'], origin_netloc)
            if norm and norm not in seen:
                seen.add(norm)
                discovered.append(norm)
            if len(discovered) >= max(0, max_pages - 1):
                break

        sem = asyncio.Semaphore(3)

        async def _crawl_one(page_url: str) -> CrawledPage:
            async with sem:
                try:
                    return await _fetch_with_retry(client, page_url)
                except (SSRFValidationError, httpx.HTTPError) as exc:
                    return CrawledPage(
                        url=page_url,
                        final_url=page_url,
                        status_code=0,
                        response_time_ms=0.0,
                        content_bytes=0,
                        wire_bytes=0,
                        headers={},
                        error=str(exc),
                    )

        if discovered:
            sub_pages = await asyncio.gather(*[_crawl_one(u) for u in discovered])
            for page in sub_pages:
                result.pages.append(page)
                # Flag only genuine HTTP 4xx/5xx responses as broken internal links
                if page.status_code >= 400:
                    result.broken_internal_links.append(page.url)
            if on_page_crawled:
                await on_page_crawled(len(result.pages))

        async def _probe_text(probe_url: str) -> tuple[Optional[int], str]:
            try:
                validate_public_url(probe_url)
                r = await client.get(probe_url, follow_redirects=True)
                return r.status_code, r.text[:25000]
            except Exception:
                return None, ''

        robots_task = _probe_text(f'{origin_base}/robots.txt')
        sitemap_task = _probe_text(f'{origin_base}/sitemap.xml')

        async def _check_http_redirect() -> Optional[bool]:
            if final_parsed.scheme != 'https':
                return False
            http_url = f'http://{origin_netloc}/'
            try:
                validate_public_url(http_url)
                r = await client.get(http_url, follow_redirects=False)
                if r.is_redirect:
                    loc = r.headers.get('location', '')
                    return loc.lower().startswith('https://')
                return False
            except Exception:
                return None

        (robots_status, robots_text), (sitemap_status, sitemap_text), redirect_ok = await asyncio.gather(
            robots_task,
            sitemap_task,
            _check_http_redirect(),
        )
        result.robots_status = robots_status
        result.robots_text = robots_text
        result.sitemap_status = sitemap_status
        result.sitemap_text = sitemap_text
        result.http_redirects_to_https = redirect_ok

        return result
