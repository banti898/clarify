from typing import List
from bs4 import BeautifulSoup

from app.models.schemas import AuditFinding, BrowserTelemetry
from app.services.crawler import CrawlResult


def analyze_accessibility(
    crawl: CrawlResult,
    browser: BrowserTelemetry,
    rendered_html: str | None = None,
) -> List[AuditFinding]:
    findings: List[AuditFinding] = []
    homepage = crawl.pages[0] if crawl.pages else None
    html_source = rendered_html if (rendered_html and len(rendered_html) > len(homepage.html if homepage else '')) else (homepage.html if homepage else '')
    if not homepage or not html_source:
        return findings

    soup = BeautifulSoup(html_source, 'lxml')

    # 1. HTML lang attribute
    html_tag = soup.find('html')
    lang = (html_tag.get('lang') or '').strip() if html_tag else ''
    findings.append(
        AuditFinding(
            id='a11y_html_lang',
            title='HTML Lang Attribute',
            category='Accessibility',
            status='Pass' if lang else 'Fail',
            priority='Low' if lang else 'High',
            summary=f'Document language declared ("{lang}").' if lang else 'Missing lang attribute on <html>.',
            measured_value=lang or 'Missing',
            explanation='Screen readers require the html lang attribute to select accurate pronunciation rules.',
            recommendation=None if lang else 'Add a valid BCP-47 language attribute to your root <html> tag.',
            code_example=None if lang else '<html lang="en">',
            tier='pro',
        )
    )

    # 2. Form Input Labels
    inputs = [
        inp for inp in soup.find_all(['input', 'select', 'textarea'])
        if (inp.get('type') or '').lower() not in ('hidden', 'submit', 'button', 'reset')
    ]
    label_fors = {lbl.get('for') for lbl in soup.find_all('label') if lbl.get('for')}
    unlabeled = 0
    for inp in inputs:
        has_aria = bool((inp.get('aria-label') or '').strip() or (inp.get('aria-labelledby') or '').strip())
        has_id_label = bool(inp.get('id') and inp.get('id') in label_fors)
        wrapped_in_label = inp.find_parent('label') is not None
        if not (has_aria or has_id_label or wrapped_in_label):
            unlabeled += 1

    if not inputs:
        findings.append(
            AuditFinding(
                id='a11y_form_labels',
                title='Form Control Labels',
                category='Accessibility',
                status='Not Applicable',
                priority='Low',
                summary='No interactive form fields detected on homepage.',
                measured_value='0 inputs',
                explanation='Form label audit applies only when form controls exist.',
                tier='pro',
            )
        )
    elif unlabeled == 0:
        findings.append(
            AuditFinding(
                id='a11y_form_labels',
                title='Form Control Labels',
                category='Accessibility',
                status='Pass',
                priority='Low',
                summary=f'All {len(inputs)} form control(s) have accessible labels.',
                measured_value=f'{len(inputs)}/{len(inputs)} labeled',
                explanation='Properly associated labels make forms navigable via screen readers and voice control.',
                tier='pro',
            )
        )
    else:
        findings.append(
            AuditFinding(
                id='a11y_form_labels',
                title='Form Control Labels',
                category='Accessibility',
                status='Fail',
                priority='High',
                summary=f'{unlabeled} of {len(inputs)} form input(s) lack accessible labels.',
                measured_value=f'{unlabeled} unlabeled',
                explanation='Inputs without <label> or aria-label cannot be identified reliably by assistive technologies.',
                recommendation='Associate a <label for="..."> or aria-label with every form control.',
                code_example='<label for="email">Email Address</label>\n<input id="email" type="email" />',
                tier='pro',
            )
        )

    # 3. Accessible Button Names
    buttons = soup.find_all('button')
    unlabeled_btns = [
        b for b in buttons
        if not (b.get_text(strip=True) or (b.get('aria-label') or '').strip() or (b.get('title') or '').strip())
    ]
    if not buttons:
        findings.append(
            AuditFinding(
                id='a11y_buttons',
                title='Accessible Button Names',
                category='Accessibility',
                status='Not Applicable',
                priority='Low',
                summary='No <button> elements found on homepage.',
                measured_value='0 buttons',
                explanation='Button label audit applies when <button> controls are present.',
                tier='pro',
            )
        )
    elif not unlabeled_btns:
        findings.append(
            AuditFinding(
                id='a11y_buttons',
                title='Accessible Button Names',
                category='Accessibility',
                status='Pass',
                priority='Low',
                summary=f'All {len(buttons)} button(s) have discernible accessible names.',
                measured_value=f'{len(buttons)}/{len(buttons)} named',
                explanation='Icon-only and text buttons expose clear names to assistive devices.',
                tier='pro',
            )
        )
    else:
        findings.append(
            AuditFinding(
                id='a11y_buttons',
                title='Accessible Button Names',
                category='Accessibility',
                status='Fail',
                priority='High',
                summary=f'{len(unlabeled_btns)} button(s) missing accessible text or aria-label.',
                measured_value=f'{len(unlabeled_btns)} unnamed',
                explanation='Icon-only buttons without aria-label are announced simply as "button" by screen readers.',
                recommendation='Add visible text or an aria-label attribute to every button.',
                code_example='<button type="button" aria-label="Open navigation menu">...</button>',
                tier='pro',
            )
        )

    # 4. Semantic Landmarks
    has_main = bool(soup.find('main') or soup.find(attrs={'role': 'main'}))
    has_nav = bool(soup.find('nav') or soup.find(attrs={'role': 'navigation'}))
    if has_main and has_nav:
        findings.append(
            AuditFinding(
                id='a11y_landmarks',
                title='Semantic HTML Landmarks',
                category='Accessibility',
                status='Pass',
                priority='Low',
                summary='<main> and <nav> landmarks present.',
                measured_value='main + nav detected',
                explanation='Landmark regions allow keyboard and screen-reader users to jump straight to content.',
                tier='pro',
            )
        )
    else:
        findings.append(
            AuditFinding(
                id='a11y_landmarks',
                title='Semantic HTML Landmarks',
                category='Accessibility',
                status='Warning',
                priority='Medium',
                summary='Missing semantic <main> or <nav> landmark element.',
                measured_value=f'main={has_main}, nav={has_nav}',
                explanation='Landmarks structure page regions clearly for assistive navigation.',
                recommendation='Wrap primary page content in <main> and primary links in <nav>.',
                tier='pro',
            )
        )

    # 5. Computed Contrast (Headless Chromium)
    if browser.tested and browser.contrast_violations is not None:
        v = browser.contrast_violations
        findings.append(
            AuditFinding(
                id='a11y_contrast',
                title='Computed Color Contrast',
                category='Accessibility',
                status='Pass' if v == 0 else 'Warning' if v <= 4 else 'Fail',
                priority='Low' if v == 0 else 'Medium' if v <= 4 else 'High',
                summary=f'{v} low-contrast text sample(s) detected in rendered DOM.',
                measured_value=f'{v} violation(s)',
                explanation='WCAG AA recommends >= 4.5:1 contrast for body text and >= 3.0:1 for large text.',
                recommendation=None if v == 0 else 'Darken foreground text or increase background contrast on flagged elements.',
                tier='pro',
            )
        )

    return findings
