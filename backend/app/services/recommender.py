from typing import List
from app.models.schemas import (
    ActionPlanItem,
    AuditFinding,
    CategoryScores,
    RecommendationsBlock,
    ReportSummary,
)

PRIORITY_RANK = {'Critical': 0, 'High': 1, 'Medium': 2, 'Low': 3}


def build_rule_based_recommendations(
    url: str,
    scores: CategoryScores,
    summary: ReportSummary,
    findings: List[AuditFinding],
) -> RecommendationsBlock:
    """
    Strictly deterministic rule-based recommender. Sorts verified Fail/Warning
    findings by severity and produces prioritized developer action steps.
    """
    actionable = [f for f in findings if f.status in ('Fail', 'Warning')]
    actionable.sort(
        key=lambda f: (
            0 if f.status == 'Fail' else 1,
            PRIORITY_RANK.get(f.priority, 4),
        )
    )

    overall_str = f'{scores.overall}/100' if scores.overall is not None else 'N/A'
    seo_str = f'{scores.seo}/100' if scores.seo is not None else 'N/A'
    perf_str = f'{scores.performance}/100' if scores.performance is not None else 'N/A'

    if summary.total_issues == 0:
        exec_summary = (
            f'{url} achieved an overall score of {overall_str} across {summary.checks_completed} '
            f'completed rule-based checks with zero critical or moderate issues detected '
            f'(SEO: {seo_str}, Performance: {perf_str}).'
        )
    else:
        exec_summary = (
            f'{url} scored {overall_str} overall across {summary.checks_completed} verified checks '
            f'(SEO: {seo_str}, Performance: {perf_str}). Identified {summary.total_issues} issue(s) '
            f'including {summary.critical_issues} critical and {summary.high_issues} high-priority items '
            f'recommended for immediate remediation.'
        )

    plan_items: List[ActionPlanItem] = []
    for item in actionable[:8]:
        rec = item.recommendation or item.explanation
        plan_items.append(
            ActionPlanItem(
                title=item.title,
                priority=item.priority,
                category=item.category,
                recommendation=rec,
            )
        )

    return RecommendationsBlock(
        source='rule_based',
        executive_summary=exec_summary,
        action_plan=plan_items,
    )
