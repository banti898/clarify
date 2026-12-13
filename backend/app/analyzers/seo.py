from typing import List
from bs4 import BeautifulSoup

from app.models.schemas import AuditFinding
from app.services.crawler import CrawlResult


def analyze_seo(crawl: CrawlResult, rendered_html: str | None = None) -> List[AuditFinding]:
    findings: List[AuditFinding] = []
    homepage = crawl.pages[0] if crawl.pages else None
    html_source = rendered_html if (rendered_html and len(rendered_html) > len(homepage.html if homepage else '')) else (homepage.html if homepage else '')

    if not homepage or not html_source:
        return [
            AuditFinding(
                id='seo_title',
                title='Document Title Tag',
                category='SEO',
                status='Not Tested',
                priority='High',
                summary='Homepage HTML was unavailable for SEO inspection.',
                explanation='Unable to inspect SEO tags because no HTML content was returned.',
                tier='free',
            )
        ]

    soup = BeautifulSoup(html_source, 'lxml')

    # 1. Document Title Tag (Lighthouse: document-title)
    title_el = soup.find('title')
    title_text = title_el.get_text(strip=True) if title_el else ''
    title_len = len(title_text)
    if not title_text:
        findings.append(
            AuditFinding(
                id='seo_title',
                title='Document Title Tag',
                category='SEO',
                status='Fail',
                priority='Critical',
                summary='Missing <title> element on homepage.',
                measured_value='0 characters',
                explanation='Search engines rely on the <title> tag as the primary clickable headline in search results.',
                recommendation='Add a unique, descriptive <title> tag inside <head>.',
                code_example='<title>Your Brand — Primary Keyword Value Proposition</title>',
                tier='free',
            )
        )
    else:
        tip = (
            'Ideal SERP display is 30–60 characters.'
            if (title_len < 20 or title_len > 70)
            else 'Optimal length for search results.'
        )
        findings.append(
            AuditFinding(
                id='seo_title',
                title='Document Title Tag',
                category='SEO',
                status='Pass',
                priority='Low',
                summary=f'Document <title> present ({title_len} chars). {tip}',
                measured_value=f'{title_len} chars ("{title_text[:55]}")',
                explanation='Search engines and screen readers have a clear descriptive page title.',
                tier='free',
            )
        )

    # 2. Meta Description (Lighthouse: meta-description)
    meta_desc_el = soup.find('meta', attrs={'name': lambda v: v and v.lower() == 'description'})
    meta_desc = (meta_desc_el.get('content') or '').strip() if meta_desc_el else ''
    desc_len = len(meta_desc)
    if not meta_desc:
        findings.append(
            AuditFinding(
                id='seo_meta_desc',
                title='Meta Description',
                category='SEO',
                status='Fail',
                priority='High',
                summary='Missing meta description on homepage.',
                measured_value='Missing',
                explanation='Without a meta description, search engines auto-generate snippets from arbitrary page text.',
                recommendation='Add a concise <meta name="description"> summarizing the page.',
                code_example='<meta name="description" content="Clear summary of your page value in 70 to 160 characters." />',
                tier='free',
            )
        )
    else:
        findings.append(
            AuditFinding(
                id='seo_meta_desc',
                title='Meta Description',
                category='SEO',
                status='Pass',
                priority='Low',
                summary=f'Meta description present ({desc_len} chars).',
                measured_value=f'{desc_len} characters',
                explanation='Meta description provides search engines with an explicit summary snippet.',
                tier='free',
            )
        )

    # 3. Crawlability / Indexing (Lighthouse: is-crawlable)
    robots_meta = soup.find('meta', attrs={'name': lambda v: v and v.lower() == 'robots'})
    robots_meta_content = (robots_meta.get('content') or '').lower() if robots_meta else ''
    x_robots = homepage.headers.get('x-robots-tag', '').lower()
    if 'noindex' in robots_meta_content or 'noindex' in x_robots:
        findings.append(
            AuditFinding(
                id='seo_crawlable',
                title='Search Indexing (Crawlability)',
                category='SEO',
                status='Fail',
                priority='Critical',
                summary='Page is blocked from indexing via noindex directive.',
                measured_value=robots_meta_content or x_robots,
                explanation='Search engines will not index pages marked with noindex.',
                recommendation='Remove the noindex directive if this page should appear in search results.',
                tier='free',
            )
        )
    else:
        findings.append(
            AuditFinding(
                id='seo_crawlable',
                title='Search Indexing (Crawlability)',
                category='SEO',
                status='Pass',
                priority='Low',
                summary='Page is indexable (no blocking noindex directives).',
                measured_value='Indexable',
                explanation='No meta robots or X-Robots-Tag directives block search indexing.',
                tier='free',
            )
        )

    # 4. Primary H1 Heading (HTML5 allows multiple H1s across sections/responsive views)
    h1_tags = [h.get_text(strip=True) for h in soup.find_all('h1') if h.get_text(strip=True)]
    if h1_tags:
        findings.append(
            AuditFinding(
                id='seo_h1',
                title='Primary H1 Heading',
                category='SEO',
                status='Pass',
                priority='Low',
                summary=f'{len(h1_tags)} <h1> heading(s) detected on homepage.',
                measured_value=f'{len(h1_tags)} H1 ("{h1_tags[0][:48]}")',
                explanation='At least one clear <h1> establishes primary topic structure for crawlers.',
                tier='free',
            )
        )
    else:
        findings.append(
            AuditFinding(
                id='seo_h1',
                title='Primary H1 Heading',
                category='SEO',
                status='Fail',
                priority='High',
                summary='No <h1> heading found on homepage.',
                measured_value='0 H1 elements',
                explanation='Pages without an <h1> lack a primary structural headline for search engines.',
                recommendation='Add one clear <h1> representing the page main subject.',
                code_example='<h1>Main Value Proposition Headline</h1>',
                tier='free',
            )
        )

    # 5. Canonical Tag (Lighthouse: canonical)
    canonical_el = soup.find(
        'link',
        rel=lambda r: r and 'canonical' in [x.lower() for x in (r if isinstance(r, list) else [r])],
    )
    canonical_href = (canonical_el.get('href') or '').strip() if canonical_el else ''
    if canonical_href.startswith(('http://', 'https://')):
        findings.append(
            AuditFinding(
                id='seo_canonical',
                title='Canonical URL Tag',
                category='SEO',
                status='Pass',
                priority='Low',
                summary='Valid absolute canonical URL configured.',
                measured_value=canonical_href,
                explanation='Canonical tags prevent duplicate content penalties from query parameters or mirrors.',
                tier='free',
            )
        )
    elif canonical_href:
        findings.append(
            AuditFinding(
                id='seo_canonical',
                title='Canonical URL Tag',
                category='SEO',
                status='Warning',
                priority='Medium',
                summary='Canonical URL is relative instead of absolute.',
                measured_value=canonical_href,
                explanation='Search engines expect an absolute https:// canonical URL.',
                recommendation='Use a full absolute URL inside <link rel="canonical">.',
                code_example=f'<link rel="canonical" href="{crawl.final_url}" />',
                tier='free',
            )
        )
    else:
        findings.append(
            AuditFinding(
                id='seo_canonical',
                title='Canonical URL Tag',
                category='SEO',
                status='Warning',
                priority='Low',
                summary='No explicit <link rel="canonical"> tag found.',
                measured_value='Missing',
                explanation='Adding a self-referencing canonical URL helps consolidate ranking signals.',
                recommendation='Add a self-referencing absolute <link rel="canonical"> inside <head>.',
                code_example=f'<link rel="canonical" href="{crawl.final_url}" />',
                tier='free',
                score=85.0,
            )
        )

    # 6. Image ALT Coverage (Lighthouse: image-alt)
    total_imgs = 0
    imgs_with_alt = 0
    for idx, page in enumerate(crawl.pages):
        src_html = html_source if idx == 0 else page.html
        if not src_html:
            continue
        psoup = BeautifulSoup(src_html, 'lxml')
        imgs = psoup.find_all('img')
        total_imgs += len(imgs)
        imgs_with_alt += sum(1 for img in imgs if img.has_attr('alt'))

    if total_imgs == 0:
        findings.append(
            AuditFinding(
                id='seo_img_alt',
                title='Image ALT Text Coverage',
                category='SEO',
                status='Not Applicable',
                priority='Low',
                summary='No <img> elements detected across scanned pages.',
                measured_value='0 images',
                explanation='Image ALT audit is not applicable when no <img> tags are rendered.',
                tier='free',
            )
        )
    else:
        ratio = (imgs_with_alt / total_imgs) * 100.0
        if ratio >= 90:
            findings.append(
                AuditFinding(
                    id='seo_img_alt',
                    title='Image ALT Text Coverage',
                    category='SEO',
                    status='Pass',
                    priority='Low',
                    summary=f'{imgs_with_alt}/{total_imgs} images include ALT attributes ({ratio:.0f}%).',
                    measured_value=f'{ratio:.1f}% coverage',
                    explanation='Image ALT attributes help image search indexing and screen-reader navigation.',
                    tier='free',
                )
            )
        elif ratio >= 70:
            findings.append(
                AuditFinding(
                    id='seo_img_alt',
                    title='Image ALT Text Coverage',
                    category='SEO',
                    status='Warning',
                    priority='Medium',
                    summary=f'{total_imgs - imgs_with_alt} image(s) missing ALT attributes.',
                    measured_value=f'{ratio:.1f}% coverage ({imgs_with_alt}/{total_imgs})',
                    explanation='Missing ALT text reduces image search visibility and accessibility compliance.',
                    recommendation='Add descriptive alt="..." attributes to informative images and alt="" to decorative ones.',
                    tier='free',
                )
            )
        else:
            findings.append(
                AuditFinding(
                    id='seo_img_alt',
                    title='Image ALT Text Coverage',
                    category='SEO',
                    status='Fail',
                    priority='High',
                    summary=f'Low image ALT coverage ({ratio:.0f}%).',
                    measured_value=f'{imgs_with_alt}/{total_imgs} images',
                    explanation='Majority of images lack alt attributes, hurting both SEO and accessibility.',
                    recommendation='Audit all <img> elements and supply meaningful alt descriptions.',
                    code_example='<img src="/hero.webp" alt="Product analytics dashboard preview" />',
                    tier='free',
                )
            )

    # 7. Robots.txt (Lighthouse: robots-txt)
    if crawl.robots_status == 200 and crawl.robots_text.strip():
        findings.append(
            AuditFinding(
                id='seo_robots',
                title='Robots.txt Availability',
                category='SEO',
                status='Pass',
                priority='Low',
                summary='Valid robots.txt file found.',
                measured_value='HTTP 200',
                explanation='Search engine crawlers can read explicit crawl directives from /robots.txt.',
                tier='free',
            )
        )
    else:
        findings.append(
            AuditFinding(
                id='seo_robots',
                title='Robots.txt Availability',
                category='SEO',
                status='Warning',
                priority='Low',
                summary='robots.txt missing or empty.',
                measured_value=f'HTTP {crawl.robots_status}' if crawl.robots_status else 'Not Found',
                explanation='A robots.txt file helps guide search bots and link directly to your XML sitemap.',
                recommendation='Serve a /robots.txt file at your domain root.',
                code_example='User-agent: *\nAllow: /\nSitemap: https://yourdomain.com/sitemap.xml',
                tier='free',
                score=85.0,
            )
        )

    # 8. XML Sitemap
    sitemap_valid = (
        crawl.sitemap_status == 200
        and ('<urlset' in crawl.sitemap_text.lower() or '<sitemapindex' in crawl.sitemap_text.lower())
    )
    if sitemap_valid:
        findings.append(
            AuditFinding(
                id='seo_sitemap',
                title='XML Sitemap',
                category='SEO',
                status='Pass',
                priority='Low',
                summary='Valid XML sitemap discovered at /sitemap.xml.',
                measured_value='HTTP 200 (Valid XML)',
                explanation='An XML sitemap accelerates URL discovery and re-indexing across search engines.',
                tier='free',
            )
        )
    else:
        findings.append(
            AuditFinding(
                id='seo_sitemap',
                title='XML Sitemap',
                category='SEO',
                status='Warning',
                priority='Low',
                summary='Valid /sitemap.xml not found at root.',
                measured_value=f'HTTP {crawl.sitemap_status}' if crawl.sitemap_status else 'Not Found',
                explanation='An XML sitemap helps search engines discover deep routes faster.',
                recommendation='Publish a /sitemap.xml file listing canonical public pages.',
                tier='free',
                score=85.0,
            )
        )

    # 9. Broken Internal Links (HTTP 4xx / 5xx)
    broken_count = len(crawl.broken_internal_links)
    if broken_count == 0:
        findings.append(
            AuditFinding(
                id='seo_broken_links',
                title='Internal Link Integrity',
                category='SEO',
                status='Pass',
                priority='Low',
                summary=f'0 broken internal links across {len(crawl.pages)} scanned page(s).',
                measured_value='0 broken links',
                explanation='All discovered internal pages resolved without HTTP 4xx/5xx errors.',
                tier='free',
            )
        )
    elif broken_count <= 2:
        findings.append(
            AuditFinding(
                id='seo_broken_links',
                title='Internal Link Integrity',
                category='SEO',
                status='Warning',
                priority='High',
                summary=f'{broken_count} broken internal link(s) returned 4xx/5xx.',
                measured_value=', '.join(crawl.broken_internal_links[:3]),
                explanation='Broken internal links waste crawl budget and hurt user trust.',
                recommendation='Update or redirect the broken internal URLs to valid destinations.',
                tier='free',
            )
        )
    else:
        findings.append(
            AuditFinding(
                id='seo_broken_links',
                title='Internal Link Integrity',
                category='SEO',
                status='Fail',
                priority='Critical',
                summary=f'{broken_count} broken internal links returned 4xx/5xx.',
                measured_value=f'{broken_count} failed routes',
                explanation='Multiple broken internal links severely degrade crawlability and site quality.',
                recommendation='Fix or remove dead internal links and configure 301 redirects for moved pages.',
                tier='free',
            )
        )

    # 10. Viewport (Lighthouse: viewport) & Open Graph
    has_viewport = bool(soup.find('meta', attrs={'name': lambda v: v and v.lower() == 'viewport'}))
    has_og = bool(soup.find('meta', attrs={'property': lambda v: v and v.lower() == 'og:title'}))
    if has_viewport:
        findings.append(
            AuditFinding(
                id='seo_viewport_og',
                title='Mobile Viewport & Open Graph',
                category='SEO',
                status='Pass',
                priority='Low',
                summary=(
                    'Responsive viewport and Open Graph tags configured.'
                    if has_og
                    else 'Mobile viewport configured (add og:title for richer social link previews).'
                ),
                measured_value='Viewport + og:title' if has_og else 'Viewport present',
                explanation='Viewport meta ensures mobile-friendly scaling required by search engines.',
                tier='free',
            )
        )
    else:
        findings.append(
            AuditFinding(
                id='seo_viewport_og',
                title='Mobile Viewport & Open Graph',
                category='SEO',
                status='Fail',
                priority='High',
                summary='Missing <meta name="viewport"> tag.',
                measured_value='Missing viewport',
                explanation='Without a viewport meta tag, mobile browsers render desktop widths and fail mobile-friendly SEO.',
                recommendation='Include a responsive viewport meta tag inside <head>.',
                code_example='<meta name="viewport" content="width=device-width, initial-scale=1.0" />',
                tier='free',
            )
        )

    return findings
