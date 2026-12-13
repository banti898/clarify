import { useEffect, useState, useCallback, useMemo } from 'react';
import { useParams, Link } from 'react-router-dom';
import { motion as Motion } from 'motion/react';
import {
  Download,
  FileJson,
  Mail,
  Lock,
  ArrowLeft,
  Sparkles,
  ExternalLink,
  Code2,
  Loader2,
  Filter,
} from 'lucide-react';
import { StatusBadge, PriorityBadge } from '../components/StatusBadge';
import EmptyReportState from '../components/EmptyReportState';
import EmailReportModal from '../components/EmailReportModal';
import PaymentGatewayModal from '../components/PaymentGatewayModal';
import { SplitFlipHeading } from '../components/SplitFlipText';
import { usePrefersReducedMotion } from '../hooks/usePrefersReducedMotion';
import {
  getAuditReport,
  getAuditPdfUrl,
  getAuditJsonUrl,
  extractApiError,
  LAST_SCAN_STORAGE_KEY,
} from '../services/auditApi';
import './DetailedReportPage.css';

const CATEGORIES = ['All', 'SEO', 'Performance', 'Security', 'Accessibility'];
const STATUS_FILTERS = ['All', 'Fail', 'Warning', 'Pass', 'Not Tested', 'Not Applicable'];

export default function DetailedReportPage() {
  const { scanId: paramScanId } = useParams();
  const scanId = paramScanId || localStorage.getItem(LAST_SCAN_STORAGE_KEY);

  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(Boolean(scanId));
  const [error, setError] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [selectedStatus, setSelectedStatus] = useState('All');
  const [emailOpen, setEmailOpen] = useState(false);
  const [payOpen, setPayOpen] = useState(false);
  const [proUnlocked, setProUnlocked] = useState(
    () => sessionStorage.getItem('clarify_pro_preview') === 'true'
  );
  const reducedMotion = usePrefersReducedMotion();

  const loadReport = useCallback(async () => {
    if (!scanId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const data = await getAuditReport(scanId);
      setReport(data);
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setLoading(false);
    }
  }, [scanId]);

  useEffect(() => {
    loadReport();
  }, [loadReport]);

  const findings = useMemo(
    () => (Array.isArray(report?.findings) ? report.findings : []),
    [report]
  );

  const isProCategory =
    (selectedCategory === 'Security' || selectedCategory === 'Accessibility') && !proUnlocked;

  const filteredFindings = useMemo(() => {
    return findings.filter((item) => {
      if (!proUnlocked && (item.category === 'Security' || item.category === 'Accessibility')) {
        return false;
      }
      const catMatch =
        selectedCategory === 'All' ||
        (item.category || '').toLowerCase() === selectedCategory.toLowerCase();
      const statusMatch = selectedStatus === 'All' || item.status === selectedStatus;
      return catMatch && statusMatch;
    });
  }, [findings, selectedCategory, selectedStatus, proUnlocked]);

  if (!scanId) {
    return <EmptyReportState />;
  }

  if (loading) {
    return (
      <div className="container report-loading">
        <Loader2 size={28} className="animate-spin" style={{ color: '#385646' }} />
        <p>Loading detailed audit report...</p>
      </div>
    );
  }

  if (error || !report) {
    return (
      <EmptyReportState
        title="Unable to Load Detailed Report"
        description={error || 'The requested audit report could not be found.'}
        isError
        onRetry={loadReport}
      />
    );
  }

  const aiPlan = report.ai_recommendations || {};
  const actionItems = Array.isArray(aiPlan.action_plan) ? aiPlan.action_plan : [];

  return (
    <div className="container report-page">
      <div className="report-topbar">
        <div>
          <Link to={`/dashboard/${scanId}`} className="back-link">
            <ArrowLeft size={15} />
            Back to Dashboard
          </Link>
          <SplitFlipHeading as="h1" className="report-title" stagger={0.018}>
            Full Technical Audit Report
          </SplitFlipHeading>
          <div className="report-meta-line">
            <a href={report.url} target="_blank" rel="noreferrer" className="meta-url mono">
              {report.url}
              <ExternalLink size={13} />
            </a>
            {report.scanned_at && (
              <span className="report-date">
                Scanned {new Date(report.scanned_at).toLocaleString()}
              </span>
            )}
          </div>
        </div>

        <div className="dashboard-actions">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => setEmailOpen(true)}
          >
            <Mail size={16} />
            Email Report
          </button>
          <a
            href={getAuditJsonUrl(scanId)}
            download={`clarify-audit-${scanId}.json`}
            className="btn btn-secondary"
          >
            <FileJson size={16} />
            Export JSON
          </a>
          <Motion.a
            whileHover={{ scale: 1.03 }}
            whileTap={{ scale: 0.97 }}
            href={getAuditPdfUrl(scanId)}
            target="_blank"
            rel="noreferrer"
            className="btn btn-primary"
          >
            <Download size={16} />
            Download PDF
          </Motion.a>
        </div>
      </div>

      {/* Action Plan */}
      {(aiPlan.executive_summary || actionItems.length > 0) && (
        <section className="surface-card ai-panel">
          <div className="ai-panel-head">
            <div className="ai-panel-title-wrap">
              <Sparkles size={18} className="ai-sparkle" />
              <h2>Prioritized Action Plan &amp; Remediation</h2>
            </div>
            <span className="ai-source-pill mono">Rule-Based Engine</span>
          </div>

          {aiPlan.executive_summary && (
            <p className="ai-exec-summary">{aiPlan.executive_summary}</p>
          )}

          {actionItems.length > 0 && (
            <div className="action-plan-list">
              {actionItems.map((step, idx) => (
                <div key={idx} className="action-plan-item">
                  <span className="action-step-num mono">{String(idx + 1).padStart(2, '0')}</span>
                  <div>
                    <div className="action-step-title">{step.title}</div>
                    <p className="action-step-desc">{step.recommendation}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Filters */}
      <div className="report-filters">
        <div className="filter-tabs" role="tablist" aria-label="Filter by category">
          {CATEGORIES.map((cat) => {
            const locked = !proUnlocked && (cat === 'Security' || cat === 'Accessibility');
            return (
              <button
                key={cat}
                type="button"
                className={`filter-tab ${selectedCategory === cat ? 'active' : ''}`}
                onClick={() => setSelectedCategory(cat)}
              >
                {cat}
                {locked && <Lock size={12} style={{ marginLeft: 5, display: 'inline' }} />}
              </button>
            );
          })}
        </div>

        <div className="status-filter-wrap">
          <Filter size={15} className="filter-icon" />
          <select
            aria-label="Filter by status"
            className="status-select"
            value={selectedStatus}
            onChange={(e) => setSelectedStatus(e.target.value)}
          >
            {STATUS_FILTERS.map((st) => (
              <option key={st} value={st}>
                Status: {st}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Detailed Findings List or Pro Upgrade Gate */}
      <div className="detailed-findings-list">
        {isProCategory ? (
          <div className="surface-card pro-gate-panel">
            <div className="pro-gate-badge mono">PRO SAAS MODULE</div>
            <h3>Unlock {selectedCategory} Audit &amp; Remediation</h3>
            <p>
              Free scans include complete SEO and Performance analysis. Upgrade to clarify Pro to
              unlock {selectedCategory} diagnostics, TLS/header verification, and contrast audits.
            </p>
            <button
              type="button"
              className="btn btn-vibrant"
              onClick={() => setPayOpen(true)}
            >
              <Lock size={15} />
              Open Payment Checkout
            </button>
          </div>
        ) : filteredFindings.length === 0 ? (
          <div className="surface-card no-matches">
            No findings match the selected category and status filters.
          </div>
        ) : (
          filteredFindings.map((item, idx) => (
            <Motion.article
              key={item.id || idx}
              className="surface-card finding-card"
              initial={reducedMotion ? false : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: reducedMotion ? 0 : 0.3, delay: reducedMotion ? 0 : Math.min(idx * 0.03, 0.25) }}
            >
              <div className="finding-card-header">
                <div className="finding-card-title-group">
                  <span className="finding-cat-chip">{item.category}</span>
                  <h3 className="finding-card-title">{item.title}</h3>
                </div>
                <div className="finding-card-badges">
                  <StatusBadge status={item.status} />
                  <PriorityBadge priority={item.priority} />
                </div>
              </div>

              {item.measured_value && (
                <div className="finding-measured mono">
                  Measured: <span>{item.measured_value}</span>
                </div>
              )}

              {item.explanation && (
                <p className="finding-explanation">{item.explanation}</p>
              )}

              {item.recommendation && (
                <div className="finding-fix-box">
                  <strong>Recommended Fix:</strong>
                  <p>{item.recommendation}</p>
                </div>
              )}

              {item.code_example && (
                <div className="finding-code-wrap">
                  <div className="finding-code-head">
                    <Code2 size={14} />
                    <span>Example Implementation</span>
                  </div>
                  <pre className="finding-code mono">
                    <code>{item.code_example}</code>
                  </pre>
                </div>
              )}
            </Motion.article>
          ))
        )}
      </div>

      <EmailReportModal
        isOpen={emailOpen}
        onClose={() => setEmailOpen(false)}
        scanId={scanId}
        targetUrl={report.url}
      />
      <PaymentGatewayModal
        isOpen={payOpen}
        onClose={() => setPayOpen(false)}
        onPreviewUnlock={() => {
          sessionStorage.setItem('clarify_pro_preview', 'true');
          setProUnlocked(true);
        }}
      />
    </div>
  );
}
