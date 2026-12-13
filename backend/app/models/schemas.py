from datetime import datetime
from typing import Any, Dict, List, Literal, Optional
from pydantic import BaseModel, Field, EmailStr


ScanStatus = Literal['running', 'completed', 'failed']
FindingStatus = Literal['Pass', 'Warning', 'Fail', 'Not Applicable', 'Not Tested']
FindingPriority = Literal['Critical', 'High', 'Medium', 'Low']


class ScanRequest(BaseModel):
    url: str = Field(..., min_length=4, max_length=2048, description='Public website URL to audit')


class ScanCreatedResponse(BaseModel):
    scan_id: str
    url: str
    status: ScanStatus
    message: str


class ScanStatusResponse(BaseModel):
    scan_id: str
    url: str
    status: ScanStatus
    current_stage: str
    pages_scanned: int = 0
    message: str = ''
    error: Optional[str] = None


class AuditFinding(BaseModel):
    id: str
    title: str
    category: Literal['SEO', 'Performance', 'Security', 'Accessibility']
    status: FindingStatus
    priority: FindingPriority
    summary: str
    measured_value: Optional[str] = None
    explanation: str
    recommendation: Optional[str] = None
    code_example: Optional[str] = None
    tier: Literal['free', 'pro'] = 'free'
    score: Optional[float] = Field(default=None, exclude=True)


class CategoryScores(BaseModel):
    overall: Optional[float] = None
    seo: Optional[float] = None
    performance: Optional[float] = None
    security: Optional[float] = None
    accessibility: Optional[float] = None


class ReportSummary(BaseModel):
    checks_completed: int = 0
    total_issues: int = 0
    critical_issues: int = 0
    high_issues: int = 0
    medium_issues: int = 0
    low_issues: int = 0
    passed_checks: int = 0


class ActionPlanItem(BaseModel):
    title: str
    priority: FindingPriority
    category: str
    recommendation: str


class RecommendationsBlock(BaseModel):
    source: Literal['rule_based'] = 'rule_based'
    executive_summary: str
    action_plan: List[ActionPlanItem] = Field(default_factory=list)


class BrowserTelemetry(BaseModel):
    tested: bool = False
    ttfb_ms: Optional[float] = None
    fcp_ms: Optional[float] = None
    lcp_ms: Optional[float] = None
    cls: Optional[float] = None
    tbt_ms: Optional[float] = None
    speed_index_ms: Optional[float] = None
    load_time_ms: Optional[float] = None
    dom_content_loaded_ms: Optional[float] = None
    total_requests: Optional[int] = None
    transfer_kb: Optional[float] = None
    console_errors: int = 0
    contrast_violations: Optional[int] = None
    lighthouse_performance: Optional[float] = None
    lighthouse_accessibility: Optional[float] = None
    lighthouse_seo: Optional[float] = None
    screenshot_data_url: Optional[str] = None
    error: Optional[str] = None


class AuditReportResponse(BaseModel):
    scan_id: str
    url: str
    scanned_at: datetime
    pages_scanned: int
    crawled_urls: List[str] = Field(default_factory=list)
    scores: CategoryScores
    summary: ReportSummary
    findings: List[AuditFinding] = Field(default_factory=list)
    ai_recommendations: RecommendationsBlock
    browser_telemetry: BrowserTelemetry = Field(default_factory=BrowserTelemetry)
    raw_metrics: Dict[str, Any] = Field(default_factory=dict)


class EmailReportRequest(BaseModel):
    recipient_email: EmailStr


class EmailReportResponse(BaseModel):
    sent: bool
    recipient_email: str
    message: str
