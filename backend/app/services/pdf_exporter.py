from io import BytesIO
from xml.sax.saxutils import escape
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

from app.models.schemas import AuditReportResponse

# Palette aligned with clarify theme (NO cover page, NO footer branding)
JUNGLE_DARK = colors.HexColor('#151d19')
MUTED_TEAL = colors.HexColor('#385646')
AZURE_MIST = colors.HexColor('#eaf4f4')
FROZEN_WATER = colors.HexColor('#cce3de')
PASS_GREEN = colors.HexColor('#006416')
WARN_AMBER = colors.HexColor('#b45309')
FAIL_RED = colors.HexColor('#dc2626')


def generate_audit_pdf(report: AuditReportResponse) -> bytes:
    """
    Generates a clean, direct technical PDF report without any cover page
    or footer branding.
    """
    buffer = BytesIO()
    doc = SimpleDocTemplate(
        buffer,
        pagesize=A4,
        leftMargin=16 * mm,
        rightMargin=16 * mm,
        topMargin=16 * mm,
        bottomMargin=16 * mm,
        title=f'clarify Audit Report - {report.url}',
    )

    styles = getSampleStyleSheet()
    title_style = ParagraphStyle(
        'ClarifyTitle',
        parent=styles['Heading1'],
        fontName='Helvetica-Bold',
        fontSize=18,
        textColor=JUNGLE_DARK,
        spaceAfter=4,
    )
    meta_style = ParagraphStyle(
        'ClarifyMeta',
        parent=styles['Normal'],
        fontName='Helvetica',
        fontSize=9,
        textColor=MUTED_TEAL,
        spaceAfter=10,
    )
    section_style = ParagraphStyle(
        'ClarifySection',
        parent=styles['Heading2'],
        fontName='Helvetica-Bold',
        fontSize=12.5,
        textColor=JUNGLE_DARK,
        spaceBefore=10,
        spaceAfter=6,
    )
    body_style = ParagraphStyle(
        'ClarifyBody',
        parent=styles['Normal'],
        fontName='Helvetica',
        fontSize=9.2,
        leading=13.5,
        textColor=JUNGLE_DARK,
    )
    cell_style = ParagraphStyle(
        'ClarifyCell',
        parent=styles['Normal'],
        fontName='Helvetica',
        fontSize=8.2,
        leading=11,
        textColor=JUNGLE_DARK,
    )

    story = []

    # Direct Header (no cover page)
    story.append(Paragraph('clarify — Website Audit Report', title_style))
    scanned_str = report.scanned_at.strftime('%Y-%m-%d %H:%M UTC')
    story.append(
        Paragraph(
            f'Target: {escape(report.url)} &nbsp;|&nbsp; Scanned: {escape(scanned_str)} '
            f'&nbsp;|&nbsp; Pages Crawled: {report.pages_scanned}',
            meta_style,
        )
    )

    # Scores Table
    s = report.scores
    score_rows = [
        ['Overall Score', 'SEO (30%)', 'Performance (25%)', 'Security (20%)', 'Accessibility (25%)'],
        [
            f'{s.overall:.1f}/100' if s.overall is not None else 'N/A',
            f'{s.seo:.1f}/100' if s.seo is not None else 'N/A',
            f'{s.performance:.1f}/100' if s.performance is not None else 'N/A',
            f'{s.security:.1f}/100' if s.security is not None else 'N/A',
            f'{s.accessibility:.1f}/100' if s.accessibility is not None else 'N/A',
        ],
    ]
    score_table = Table(score_rows, colWidths=[35 * mm] * 5)
    score_table.setStyle(
        TableStyle(
            [
                ('BACKGROUND', (0, 0), (-1, 0), JUNGLE_DARK),
                ('TEXTCOLOR', (0, 0), (-1, 0), colors.white),
                ('FONTNAME', (0, 0), (-1, 0), 'Helvetica-Bold'),
                ('FONTSIZE', (0, 0), (-1, 0), 8.5),
                ('BACKGROUND', (0, 1), (-1, 1), AZURE_MIST),
                ('TEXTCOLOR', (0, 1), (-1, 1), JUNGLE_DARK),
                ('FONTNAME', (0, 1), (-1, 1), 'Helvetica-Bold'),
                ('FONTSIZE', (0, 1), (-1, 1), 10.5),
                ('ALIGN', (0, 0), (-1, -1), 'CENTER'),
                ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
                ('GRID', (0, 0), (-1, -1), 0.6, FROZEN_WATER),
                ('TOPPADDING', (0, 0), (-1, -1), 7),
                ('BOTTOMPADDING', (0, 0), (-1, -1), 7),
            ]
        )
    )
    story.append(score_table)
    story.append(Spacer(1, 8))

    # Executive Summary
    story.append(Paragraph('Executive Summary', section_style))
    story.append(Paragraph(escape(report.ai_recommendations.executive_summary), body_style))
    story.append(Spacer(1, 6))

    # Action Plan
    if report.ai_recommendations.action_plan:
        story.append(Paragraph('Prioritized Remediation Plan', section_style))
        for idx, item in enumerate(report.ai_recommendations.action_plan, start=1):
            story.append(
                Paragraph(
                    f'<b>{idx:02d}. [{escape(item.priority)}] {escape(item.title)} ({escape(item.category)})</b> — '
                    f'{escape(item.recommendation)}',
                    body_style,
                )
            )
            story.append(Spacer(1, 3))
        story.append(Spacer(1, 6))

    # Detailed Findings Table
    story.append(Paragraph('Verified Diagnostic Findings', section_style))
    table_data = [['Check', 'Category', 'Status', 'Priority', 'Measured / Fix']]
    for f in report.findings:
        detail_parts = []
        if f.measured_value:
            detail_parts.append(f'Measured: {f.measured_value}')
        if f.recommendation:
            detail_parts.append(f'Fix: {f.recommendation}')
        elif f.summary:
            detail_parts.append(f.summary)

        status_color = '#151d19'
        if f.status == 'Pass':
            status_color = '#006416'
        elif f.status == 'Warning':
            status_color = '#b45309'
        elif f.status == 'Fail':
            status_color = '#dc2626'

        table_data.append(
            [
                Paragraph(escape(f.title), cell_style),
                Paragraph(escape(f.category), cell_style),
                Paragraph(f'<font color="{status_color}"><b>{escape(f.status)}</b></font>', cell_style),
                Paragraph(escape(f.priority), cell_style),
                Paragraph(escape(' | '.join(detail_parts)), cell_style),
            ]
        )

    findings_table = Table(
        table_data,
        colWidths=[38 * mm, 24 * mm, 21 * mm, 19 * mm, 76 * mm],
        repeatRows=1,
    )
    findings_table.setStyle(
        TableStyle(
            [
                ('BACKGROUND', (0, 0), (-1, 0), MUTED_TEAL),
                ('TEXTCOLOR', (0, 0), (-1, 0), colors.white),
                ('FONTNAME', (0, 0), (-1, 0), 'Helvetica-Bold'),
                ('FONTSIZE', (0, 0), (-1, 0), 8.5),
                ('ROWBACKGROUNDS', (0, 1), (-1, -1), [colors.white, AZURE_MIST]),
                ('GRID', (0, 0), (-1, -1), 0.45, FROZEN_WATER),
                ('VALIGN', (0, 0), (-1, -1), 'TOP'),
                ('TOPPADDING', (0, 0), (-1, -1), 5),
                ('BOTTOMPADDING', (0, 0), (-1, -1), 5),
                ('LEFTPADDING', (0, 0), (-1, -1), 5),
                ('RIGHTPADDING', (0, 0), (-1, -1), 5),
            ]
        )
    )
    story.append(findings_table)

    doc.build(story)
    return buffer.getvalue()
