import asyncio
from email.message import EmailMessage
import smtplib

from app.config import Settings
from app.models.schemas import AuditReportResponse
from app.services.pdf_exporter import generate_audit_pdf


class MailConfigurationError(RuntimeError):
    """Raised when SMTP settings are missing."""


def _send_sync(settings: Settings, recipient: str, report: AuditReportResponse, pdf_bytes: bytes) -> None:
    msg = EmailMessage()
    msg['Subject'] = f'clarify Audit Report — {report.url}'
    msg['From'] = f'{settings.smtp_from_name} <{settings.smtp_user}>'
    msg['To'] = recipient

    s = report.scores
    body_text = (
        f'clarify Website Audit Summary for {report.url}\n\n'
        f'Overall Score: {s.overall if s.overall is not None else "N/A"}/100\n'
        f'SEO: {s.seo if s.seo is not None else "N/A"}/100\n'
        f'Performance: {s.performance if s.performance is not None else "N/A"}/100\n'
        f'Security: {s.security if s.security is not None else "N/A"}/100\n'
        f'Accessibility: {s.accessibility if s.accessibility is not None else "N/A"}/100\n\n'
        f'{report.ai_recommendations.executive_summary}\n\n'
        f'The full PDF audit report is attached.'
    )
    msg.set_content(body_text)

    msg.add_attachment(
        pdf_bytes,
        maintype='application',
        subtype='pdf',
        filename=f'clarify-audit-{report.scan_id}.pdf',
    )

    with smtplib.SMTP(settings.smtp_host, settings.smtp_port, timeout=20) as server:
        server.ehlo()
        server.starttls()
        server.ehlo()
        server.login(settings.smtp_user, settings.smtp_app_password)
        server.send_message(msg)


async def send_report_email(
    settings: Settings,
    recipient: str,
    report: AuditReportResponse,
) -> None:
    if not settings.smtp_configured:
        raise MailConfigurationError(
            'SMTP email is not configured yet. Add SMTP_USER and your Google App Password to backend/.env.'
        )

    pdf_bytes = generate_audit_pdf(report)
    await asyncio.to_thread(_send_sync, settings, recipient, report, pdf_bytes)
