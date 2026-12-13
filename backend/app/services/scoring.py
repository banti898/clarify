from typing import Dict, List, Optional, Tuple
from app.models.schemas import AuditFinding, BrowserTelemetry, CategoryScores, ReportSummary

CATEGORY_WEIGHTS = {
    'seo': 0.30,
    'performance': 0.25,
    'security': 0.20,
    'accessibility': 0.25,
}

STATUS_POINTS = {
    'Pass': 100.0,
    'Warning': 55.0,
    'Fail': 0.0,
}


def compute_scores_and_summary(
    findings: List[AuditFinding],
    browser: Optional[BrowserTelemetry] = None,
) -> Tuple[CategoryScores, ReportSummary]:
    buckets: Dict[str, List[float]] = {k: [] for k in CATEGORY_WEIGHTS}

    checks_completed = 0
    total_issues = 0
    critical_issues = 0
    high_issues = 0
    medium_issues = 0
    low_issues = 0
    passed_checks = 0

    for item in findings:
        cat_key = item.category.lower()
        if item.status in STATUS_POINTS:
            checks_completed += 1
            if cat_key in buckets:
                pts = item.score if item.score is not None else STATUS_POINTS[item.status]
                buckets[cat_key].append(float(pts))

        if item.status == 'Pass':
            passed_checks += 1
        elif item.status in ('Fail', 'Warning'):
            total_issues += 1
            if item.priority == 'Critical':
                critical_issues += 1
            elif item.priority == 'High':
                high_issues += 1
            elif item.priority == 'Medium':
                medium_issues += 1
            else:
                low_issues += 1

    def _avg(vals: List[float]) -> Optional[float]:
        if not vals:
            return None
        return round(sum(vals) / len(vals), 1)

    cat_scores = {k: _avg(v) for k, v in buckets.items()}

    # Calibrate with real Lighthouse category scores when PageSpeed telemetry is present
    # so live and local reports align closely with Google PageSpeed Insights.
    if browser is not None:
        lighthouse_calibration = {
            'performance': (browser.lighthouse_performance, 0.90),
            'accessibility': (browser.lighthouse_accessibility, 0.85),
            'seo': (browser.lighthouse_seo, 0.80),
        }
        for key, (lh_val, lh_weight) in lighthouse_calibration.items():
            if lh_val is not None:
                rule_val = cat_scores.get(key)
                if rule_val is not None:
                    cat_scores[key] = round(lh_weight * lh_val + (1.0 - lh_weight) * rule_val, 1)
                else:
                    cat_scores[key] = round(lh_val, 1)

    weighted_sum = 0.0
    weight_total = 0.0
    for k, weight in CATEGORY_WEIGHTS.items():
        if cat_scores[k] is not None:
            weighted_sum += cat_scores[k] * weight
            weight_total += weight

    overall = round(weighted_sum / weight_total, 1) if weight_total > 0 else None

    return (
        CategoryScores(
            overall=overall,
            seo=cat_scores['seo'],
            performance=cat_scores['performance'],
            security=cat_scores['security'],
            accessibility=cat_scores['accessibility'],
        ),
        ReportSummary(
            checks_completed=checks_completed,
            total_issues=total_issues,
            critical_issues=critical_issues,
            high_issues=high_issues,
            medium_issues=medium_issues,
            low_issues=low_issues,
            passed_checks=passed_checks,
        ),
    )
