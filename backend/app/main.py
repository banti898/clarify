import asyncio
from collections import defaultdict, deque
from contextlib import asynccontextmanager
import time
import uuid

from fastapi import FastAPI, HTTPException, Query, Request, Response
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.config import get_settings
from app.models.schemas import (
    AuditReportResponse,
    EmailReportRequest,
    EmailReportResponse,
    ScanCreatedResponse,
    ScanRequest,
    ScanStatusResponse,
)
from app.security.ssrf import SSRFValidationError, validate_public_url
from app.services.mailer import MailConfigurationError, send_report_email
from app.services.orchestrator import execute_audit_pipeline
from app.services.pdf_exporter import generate_audit_pdf
from app.storage.repository import ScanRepository

settings = get_settings()
repo = ScanRepository(settings)

# Lightweight in-memory sliding-window IP rate limiter for open scanner
_rate_buckets: dict[str, deque[float]] = defaultdict(deque)


def _enforce_rate_limit(request: Request) -> None:
    client_ip = request.client.host if request.client else 'unknown'
    now = time.monotonic()
    window = _rate_buckets[client_ip]
    while window and now - window[0] > 60.0:
        window.popleft()
    if len(window) >= settings.rate_limit_per_minute:
        raise HTTPException(
            status_code=429,
            detail=f'Rate limit exceeded ({settings.rate_limit_per_minute} scans/minute). Please wait briefly.',
        )
    window.append(now)


@asynccontextmanager
async def lifespan(_app: FastAPI):
    await repo.connect()
    yield
    await repo.disconnect()


app = FastAPI(
    title='Clarify Website Intelligence API',
    version='1.0.0',
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=['*'],
    allow_headers=['*'],
)


@app.get('/api/health')
async def health_check():
    return {
        'status': 'ok',
        'app': settings.app_name,
        'mongodb_connected': repo.mongo_connected,
        'smtp_configured': settings.smtp_configured,
    }


@app.get('/api/audit/recent')
async def list_recent_audits(limit: int = Query(default=8, ge=1, le=25)):
    items = await repo.list_recent_scans(limit=limit)
    return {'items': items}


@app.post('/api/audit/scan', response_model=ScanCreatedResponse)
async def start_scan(payload: ScanRequest, request: Request):
    _enforce_rate_limit(request)

    try:
        clean_url = validate_public_url(payload.url)
    except SSRFValidationError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    scan_id = uuid.uuid4().hex[:12]
    await repo.create_scan(
        {
            'scan_id': scan_id,
            'url': clean_url,
            'status': 'running',
            'current_stage': 'validating',
            'pages_scanned': 0,
            'message': 'Initializing live website audit...',
            'error': None,
            'report': None,
        }
    )

    asyncio.create_task(execute_audit_pipeline(scan_id, clean_url, settings, repo))

    return ScanCreatedResponse(
        scan_id=scan_id,
        url=clean_url,
        status='running',
        message='Website audit started.',
    )


@app.get('/api/audit/{scan_id}', response_model=ScanStatusResponse)
async def get_scan_status(scan_id: str):
    doc = await repo.get_scan(scan_id)
    if not doc:
        raise HTTPException(status_code=404, detail='Audit scan not found.')

    return ScanStatusResponse(
        scan_id=doc['scan_id'],
        url=doc['url'],
        status=doc['status'],
        current_stage=doc.get('current_stage', 'validating'),
        pages_scanned=doc.get('pages_scanned', 0),
        message=doc.get('message', ''),
        error=doc.get('error'),
    )


async def _get_completed_report(scan_id: str) -> AuditReportResponse:
    doc = await repo.get_scan(scan_id)
    if not doc:
        raise HTTPException(status_code=404, detail='Audit scan not found.')
    if doc['status'] == 'failed':
        raise HTTPException(status_code=400, detail=doc.get('error') or 'Audit failed.')
    if doc['status'] != 'completed' or not doc.get('report'):
        raise HTTPException(status_code=409, detail='Audit is still in progress.')
    return AuditReportResponse.model_validate(doc['report'])


@app.get('/api/audit/{scan_id}/report', response_model=AuditReportResponse)
async def get_scan_report(scan_id: str):
    return await _get_completed_report(scan_id)


@app.get('/api/audit/{scan_id}/pdf')
async def download_scan_pdf(scan_id: str):
    report = await _get_completed_report(scan_id)
    pdf_bytes = generate_audit_pdf(report)
    return Response(
        content=pdf_bytes,
        media_type='application/pdf',
        headers={
            'Content-Disposition': f'attachment; filename="clarify-audit-{scan_id}.pdf"'
        },
    )


@app.get('/api/audit/{scan_id}/export')
async def export_scan_report(
    scan_id: str,
    format: str = Query(default='json', pattern='^(json|pdf)$'),
):
    report = await _get_completed_report(scan_id)
    if format == 'pdf':
        pdf_bytes = generate_audit_pdf(report)
        return Response(
            content=pdf_bytes,
            media_type='application/pdf',
            headers={
                'Content-Disposition': f'attachment; filename="clarify-audit-{scan_id}.pdf"'
            },
        )
    return JSONResponse(
        content=report.model_dump(mode='json'),
        headers={
            'Content-Disposition': f'attachment; filename="clarify-audit-{scan_id}.json"'
        },
    )


@app.post('/api/audit/{scan_id}/email', response_model=EmailReportResponse)
async def email_scan_report(scan_id: str, payload: EmailReportRequest):
    report = await _get_completed_report(scan_id)
    try:
        await send_report_email(settings, payload.recipient_email, report)
        return EmailReportResponse(
            sent=True,
            recipient_email=payload.recipient_email,
            message=f'Audit report sent to {payload.recipient_email}.',
        )
    except MailConfigurationError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f'Failed to send email via SMTP: {exc}') from exc
