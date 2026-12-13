import { useEffect, useState, useCallback, useRef, useMemo } from 'react';
import { useParams, Link } from 'react-router-dom';
import { motion as Motion } from 'motion/react';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Cell,
  PieChart,
  Pie,
} from 'recharts';
import {
  FileText,
  Download,
  FileJson,
  Mail,
  Lock,
  ExternalLink,
  Search,
  Gauge,
  ShieldCheck,
  Eye,
  Clock,
  Layers,
  Loader2,
  Activity,
  Monitor,
} from 'lucide-react';
import ScoreRing from '../components/ScoreRing';
import { StatusBadge, PriorityBadge } from '../components/StatusBadge';
import EmptyReportState from '../components/EmptyReportState';
import EmailReportModal from '../components/EmailReportModal';
import PaymentGatewayModal from '../components/PaymentGatewayModal';
import { SplitFlipHeading } from '../components/SplitFlipText';
import { usePrefersReducedMotion } from '../hooks/usePrefersReducedMotion';
import { useTheme } from 'next-themes';
import {
  getAuditReport,
  getAuditPdfUrl,
  getAuditJsonUrl,
  extractApiError,
  LAST_SCAN_STORAGE_KEY,
} from '../services/auditApi';
import './DashboardPage.css';

gsap.registerPlugin(ScrollTrigger);

const CATEGORY_META = [
  { key: 'seo', label: 'SEO', weight: '30%', Icon: Search, isPro: false },
  { key: 'performance', label: 'Performance', weight: '25%', Icon: Gauge, isPro: false },
  { key: 'security', label: 'Security', weight: '20%', Icon: ShieldCheck, isPro: true },
  { key: 'accessibility', label: 'Accessibility', weight: '25%', Icon: Eye, isPro: true },
];

function getBarColor(score) {
  if (score >= 80) return '#00c82b';
  if (score >= 55) return '#558269';
  if (score >= 35) return '#d97706';
  return '#dc2626';
}

export default function DashboardPage() {
  const { scanId: paramScanId } = useParams();
  const scanId = paramScanId || localStorage.getItem(LAST_SCAN_STORAGE_KEY);

  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(Boolean(scanId));
  const [error, setError] = useState('');
  const [emailOpen, setEmailOpen] = useState(false);
  const [payOpen, setPayOpen] = useState(false);
  const [proUnlocked, setProUnlocked] = useState(
    () => sessionStorage.getItem('clarify_pro_preview') === 'true'
  );
  const pageRef = useRef(null);
  const reducedMotion = usePrefersReducedMotion();
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme === 'dark';

  const chartTooltipStyle = useMemo(
    () => ({
      backgroundColor: isDark ? '#1c1917' : '#fdfffd',
      border: isDark ? '1px solid rgba(214, 211, 209, 0.2)' : '1px solid rgba(42, 57, 51, 0.14)',
      borderRadius: '11px',
      color: isDark ? '#fafaf9' : '#151d19',
      boxShadow: '0 8px 20px rgba(0, 0, 0, 0.28)',
    }),
    [isDark]
  );

  const axisStroke = isDark ? '#a8a29e' : '#557366';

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

  useEffect(() => {
    if (!report || !pageRef.current || reducedMotion) return undefined;

    const ctx = gsap.context(() => {
      gsap.from('.dash-reveal', {
        opacity: 0,
        y: 22,
        duration: 0.55,
        stagger: 0.06,
        ease: 'power3.out',
        force3D: true,
        clearProps: 'transform,opacity',
      });
    }, pageRef);

    return () => ctx.revert();
  }, [report, reducedMotion]);

  if (!scanId) {
    return <EmptyReportState />;
  }

  if (loading) {
    return (
      <div className="container dashboard-loading">
        <Loader2 size={28} className="animate-spin" style={{ color: '#385646' }} />
        <p>Loading audit dashboard...</p>
      </div>
    );
  }

  if (error || !report) {
    return (
      <EmptyReportState
        title="Unable to Load Audit Dashboard"
        description={error || 'The requested audit report could not be found.'}
        isError
        onRetry={loadReport}
      />
    );
  }

  const scores = report.scores || {};
  const summary = report.summary || {};
  const browser = report.browser_telemetry || {};
  const findings = Array.isArray(report.findings) ? report.findings : [];

  const categoryChartData = CATEGORY_META.map((cat) => ({
    name: cat.label,
    score:
      cat.isPro && !proUnlocked
        ? 0
        : typeof scores[cat.key] === 'number'
        ? Math.round(scores[cat.key])
        : 0,
  }));

  const severityChartData = [
    { name: 'Critical', value: summary.critical_issues || 0, color: '#dc2626' },
    { name: 'High', value: summary.high_issues || 0, color: '#ea580c' },
    { name: 'Medium', value: summary.medium_issues || 0, color: '#d97706' },
    { name: 'Low', value: summary.low_issues || 0, color: '#558269' },
    { name: 'Passed', value: summary.passed_checks || 0, color: '#00c82b' },
  ].filter((d) => d.value > 0);

  const visibleFindings = proUnlocked
    ? findings
    : findings.filter((f) => f.category === 'SEO' || f.category === 'Performance');
  const recentFindings = visibleFindings.slice(0, 6);

  return (
    <div ref={pageRef} className="container dashboard-page">
      {/* Top Header */}
      <div className="dashboard-header">
        <div>
          <span className="dash-eyebrow mono">CLARIFY INTELLIGENCE OVERVIEW</span>
          <SplitFlipHeading as="h1" className="dashboard-title" stagger={0.018}>
            Website Health Overview
          </SplitFlipHeading>
          <div className="dashboard-meta">
            <a
              href={report.url}
              target="_blank"
              rel="noreferrer"
              className="meta-url mono"
            >
              {report.url}
              <ExternalLink size={13} />
            </a>
            {report.scanned_at && (
              <span className="meta-item">
                <Clock size={14} />
                {new Date(report.scanned_at).toLocaleString()}
              </span>
            )}
            {typeof report.pages_scanned === 'number' && (
              <span className="meta-item">
                <Layers size={14} />
                {report.pages_scanned} page{report.pages_scanned === 1 ? '' : 's'} scanned
              </span>
            )}
          </div>
        </div>

        <div className="dashboard-actions">
          <Link to={`/report/${scanId}`} className="btn btn-secondary">
            <FileText size={16} />
            Full Report
          </Link>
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
            JSON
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
            PDF
          </Motion.a>
        </div>
      </div>

      {/* Overall + Category Score Grid */}
      <div className="scores-overview-grid">
        <div className="surface-card overall-score-card dash-reveal">
          <ScoreRing score={scores.overall} size={138} strokeWidth={11} label="Overall" />
          <div className="overall-score-meta">
            <h3>Weighted Health Score</h3>
            <p>
              Computed from {summary.checks_completed ?? findings.length} completed rule-based
              checks across crawled routes.
            </p>
          </div>
        </div>

        <div className="category-scores-grid">
          {CATEGORY_META.map((cat) => {
            const Icon = cat.Icon;
            const val = scores[cat.key];
            const isLocked = cat.isPro && !proUnlocked;

            return (
              <div
                key={cat.key}
                className={`surface-card-interactive category-score-card dash-reveal ${
                  isLocked ? 'is-pro-locked' : ''
                }`}
              >
                <div className="cat-card-top">
                  <div className="cat-label-group">
                    <span className="cat-icon-wrap">
                      <Icon size={16} className="cat-icon" />
                    </span>
                    <span>{cat.label}</span>
                  </div>
                  <span className="cat-weight mono">
                    {isLocked ? 'PRO TIER' : cat.weight}
                  </span>
                </div>

                {isLocked ? (
                  <div className="pro-lock-row">
                    <p className="pro-lock-desc">
                      Unlock full {cat.label} diagnostics &amp; fixes with Clarify Pro.
                    </p>
                    <button
                      type="button"
                      className="btn btn-vibrant pro-unlock-btn"
                      onClick={() => setPayOpen(true)}
                    >
                      <Lock size={14} />
                      Unlock Pro
                    </button>
                  </div>
                ) : (
                  <div className="cat-score-row">
                    <ScoreRing score={val} size={78} strokeWidth={7} label="" />
                    <div className="cat-stats">
                      <div className="cat-stat-line">
                        <span>Status</span>
                        <strong>
                          {typeof val === 'number'
                            ? val >= 80
                              ? 'Strong'
                              : val >= 55
                              ? 'Moderate'
                              : 'Needs Work'
                            : 'N/A'}
                        </strong>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Headless Browser Core Web Vitals + Rendered Page Snapshot */}
      {(browser.tested || browser.screenshot_data_url) && (
        <div
          className={`telemetry-preview-grid ${
            browser.screenshot_data_url ? 'has-preview' : ''
          }`}
        >
          {browser.tested && (
            <div className="surface-card cwv-strip dash-reveal">
              <div className="cwv-head">
                <Activity size={16} />
                <span>Headless Browser Telemetry (Real Render Pass)</span>
              </div>
              <div className="cwv-grid">
                <div className="cwv-metric">
                  <span className="cwv-label">TTFB</span>
                  <strong className="mono">{browser.ttfb_ms != null ? `${browser.ttfb_ms} ms` : '—'}</strong>
                </div>
                <div className="cwv-metric">
                  <span className="cwv-label">FCP</span>
                  <strong className="mono">{browser.fcp_ms != null ? `${browser.fcp_ms} ms` : '—'}</strong>
                </div>
                <div className="cwv-metric">
                  <span className="cwv-label">LCP</span>
                  <strong className="mono">{browser.lcp_ms != null ? `${browser.lcp_ms} ms` : '—'}</strong>
                </div>
                <div className="cwv-metric">
                  <span className="cwv-label">CLS</span>
                  <strong className="mono">{browser.cls != null ? browser.cls : '—'}</strong>
                </div>
                <div className="cwv-metric">
                  <span className="cwv-label">TBT</span>
                  <strong className="mono">{browser.tbt_ms != null ? `${browser.tbt_ms} ms` : '—'}</strong>
                </div>
                <div className="cwv-metric">
                  <span className="cwv-label">Speed Index</span>
                  <strong className="mono">
                    {browser.speed_index_ms != null ? `${browser.speed_index_ms} ms` : '—'}
                  </strong>
                </div>
                <div className="cwv-metric">
                  <span className="cwv-label">Load Time</span>
                  <strong className="mono">{browser.load_time_ms != null ? `${browser.load_time_ms} ms` : '—'}</strong>
                </div>
                <div className="cwv-metric">
                  <span className="cwv-label">Requests / Size</span>
                  <strong className="mono">
                    {browser.total_requests ?? 0} / {browser.transfer_kb ?? 0} KB
                  </strong>
                </div>
              </div>
            </div>
          )}

          {browser.screenshot_data_url && (
            <div className="surface-card site-preview-card dash-reveal">
              <div className="preview-card-head">
                <div className="cwv-head">
                  <Monitor size={16} />
                  <span>Rendered Viewport Snapshot</span>
                </div>
                <span className="preview-viewport-tag mono">Desktop</span>
              </div>
              <div className="preview-browser-frame">
                <div className="preview-chrome-bar" aria-hidden="true">
                  <span className="preview-dots">
                    <i />
                    <i />
                    <i />
                  </span>
                  <span className="preview-address mono">{report.url}</span>
                </div>
                <img
                  src={browser.screenshot_data_url}
                  alt={`Captured desktop viewport of ${report.url}`}
                  className="preview-screenshot-img"
                  loading="lazy"
                />
              </div>
            </div>
          )}
        </div>
      )}

      {/* Issue Summary Strip */}
      <div className="summary-strip">
        <div className="surface-card summary-kpi dash-reveal">
          <span className="kpi-label">Total Issues</span>
          <span className="kpi-value">{summary.total_issues ?? 0}</span>
        </div>
        <div className="surface-card summary-kpi is-critical dash-reveal">
          <span className="kpi-label">Critical</span>
          <span className="kpi-value">{summary.critical_issues ?? 0}</span>
        </div>
        <div className="surface-card summary-kpi is-high dash-reveal">
          <span className="kpi-label">High Priority</span>
          <span className="kpi-value">{summary.high_issues ?? 0}</span>
        </div>
        <div className="surface-card summary-kpi is-medium dash-reveal">
          <span className="kpi-label">Medium Priority</span>
          <span className="kpi-value">{summary.medium_issues ?? 0}</span>
        </div>
        <div className="surface-card summary-kpi is-pass dash-reveal">
          <span className="kpi-label">Passed Checks</span>
          <span className="kpi-value">{summary.passed_checks ?? 0}</span>
        </div>
      </div>

      {/* Charts Row */}
      <div className="charts-grid">
        <div className="surface-card chart-card dash-reveal">
          <h3 className="chart-title">Category Score Comparison</h3>
          <div className="chart-box">
            <ResponsiveContainer width="100%" height={240}>
              <BarChart data={categoryChartData} margin={{ top: 10, right: 10, left: -18, bottom: 0 }}>
                <XAxis dataKey="name" stroke={axisStroke} fontSize={12} tickLine={false} axisLine={false} />
                <YAxis domain={[0, 100]} stroke={axisStroke} fontSize={12} tickLine={false} axisLine={false} />
                <Tooltip
                  cursor={{ fill: 'rgba(107, 144, 128, 0.09)' }}
                  contentStyle={chartTooltipStyle}
                />
                <Bar dataKey="score" radius={[8, 8, 0, 0]} maxBarSize={48}>
                  {categoryChartData.map((entry) => (
                    <Cell key={entry.name} fill={getBarColor(entry.score)} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="surface-card chart-card dash-reveal">
          <h3 className="chart-title">Findings Distribution</h3>
          <div className="chart-box">
            {severityChartData.length > 0 ? (
              <ResponsiveContainer width="100%" height={240}>
                <PieChart>
                  <Pie
                    data={severityChartData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={56}
                    outerRadius={86}
                    paddingAngle={3}
                  >
                    {severityChartData.map((item) => (
                      <Cell key={item.name} fill={item.color} />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={chartTooltipStyle} />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <p className="chart-empty">No findings distribution available.</p>
            )}
          </div>
        </div>
      </div>

      {/* Recent Findings */}
      <div className="surface-card recent-findings-card dash-reveal">
        <div className="recent-head">
          <div>
            <h3 className="chart-title">Key Audit Findings</h3>
            <p className="recent-sub">
              Showing top {recentFindings.length} {proUnlocked ? '' : 'SEO & Performance '}checks from this scan
            </p>
          </div>
          <div className="dashboard-actions">
            {!proUnlocked && (
              <button
                type="button"
                className="btn btn-vibrant"
                onClick={() => setPayOpen(true)}
              >
                <Lock size={15} />
                Unlock Security &amp; A11y
              </button>
            )}
            <Link to={`/report/${scanId}`} className="btn btn-secondary">
              View Full Report ({visibleFindings.length})
            </Link>
          </div>
        </div>

        <div className="findings-table-wrap">
          <table className="findings-table">
            <thead>
              <tr>
                <th>Check</th>
                <th>Category</th>
                <th>Status</th>
                <th>Priority</th>
                <th>Measured Detail</th>
              </tr>
            </thead>
            <tbody>
              {recentFindings.map((item, idx) => (
                <tr key={item.id || idx}>
                  <td className="finding-name">{item.title}</td>
                  <td className="finding-cat">{item.category}</td>
                  <td>
                    <StatusBadge status={item.status} />
                  </td>
                  <td>
                    <PriorityBadge priority={item.priority} />
                  </td>
                  <td className="finding-detail">{item.summary || item.measured_value || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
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
