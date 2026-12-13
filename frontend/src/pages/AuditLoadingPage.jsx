import { useEffect, useState, useCallback } from 'react';
import { useParams, useLocation, useNavigate, Link } from 'react-router-dom';
import { motion as Motion } from 'motion/react';
import {
  CheckCircle2,
  Loader2,
  Circle,
  AlertCircle,
  Globe,
  ArrowLeft,
} from 'lucide-react';
import { getAuditStatus, extractApiError } from '../services/auditApi';
import { usePrefersReducedMotion } from '../hooks/usePrefersReducedMotion';
import './AuditLoadingPage.css';

const SCAN_STAGES = [
  { key: 'validating', label: 'URL Validation & SSRF Security Check', detail: 'Verifying public DNS resolution and protocol safety' },
  { key: 'crawling', label: 'Website Crawling & HTML Extraction', detail: 'Fetching homepage and discovering up to 10 internal pages' },
  { key: 'seo', label: 'SEO & Content Structure Analysis', detail: 'Inspecting metadata, headings, links, sitemap, and robots.txt' },
  { key: 'performance', label: 'Performance & Security Audit', detail: 'Measuring response latency, headers, SSL, and payload size' },
  { key: 'accessibility', label: 'Accessibility & Scoring Engine', detail: 'Checking semantic HTML, labels, ALT text, and computing weights' },
  { key: 'ai_analysis', label: 'Generating Explanations & Recommendations', detail: 'Synthesizing prioritized developer fixes from verified findings' },
];

export default function AuditLoadingPage() {
  const { scanId } = useParams();
  const location = useLocation();
  const navigate = useNavigate();

  const [scanState, setScanState] = useState({
    status: 'running',
    url: location.state?.url || '',
    current_stage: 'validating',
    pages_scanned: 0,
    message: 'Initializing live website audit...',
  });
  const [error, setError] = useState('');
  const reducedMotion = usePrefersReducedMotion();

  const pollStatus = useCallback(async () => {
    if (!scanId) return;
    try {
      const data = await getAuditStatus(scanId);
      setScanState((prev) => ({
        ...prev,
        ...data,
        url: data.url || prev.url,
      }));

      if (data.status === 'completed') {
        navigate(`/dashboard/${scanId}`, { replace: true });
      } else if (data.status === 'failed') {
        setError(data.error || 'The website audit failed. Please check the URL and try again.');
      }
    } catch (err) {
      setError(extractApiError(err));
    }
  }, [scanId, navigate]);

  useEffect(() => {
    pollStatus();
    const timer = setInterval(() => {
      if (!error && scanState.status !== 'completed' && scanState.status !== 'failed') {
        pollStatus();
      }
    }, 1500);

    return () => clearInterval(timer);
  }, [pollStatus, error, scanState.status]);

  const currentStageIdx = Math.max(
    0,
    SCAN_STAGES.findIndex((s) => s.key === scanState.current_stage)
  );

  return (
    <div className="container loading-page">
      <Motion.div
        className="surface-card loading-card"
        initial={reducedMotion ? false : { opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: reducedMotion ? 0 : 0.45, ease: [0.22, 1, 0.36, 1] }}
      >
        <div className="loading-header">
          <div className={`loading-radar ${error ? 'is-error' : ''}`}>
            {error ? (
              <AlertCircle size={26} />
            ) : (
              <Loader2 size={26} className="animate-spin" />
            )}
          </div>
          <h1 className="loading-title">
            {error ? 'Audit Interrupted' : 'Analyzing Target Website'}
          </h1>
          {scanState.url && (
            <div className="loading-url-pill mono">
              <Globe size={14} />
              <span>{scanState.url}</span>
            </div>
          )}
          <p className="loading-subtitle">
            {error
              ? error
              : scanState.message || 'Running real-time checks on the target website...'}
          </p>
        </div>

        {!error && (
          <div className="stages-list" aria-label="Scanning stages">
            {SCAN_STAGES.map((stage, idx) => {
              const isDone = idx < currentStageIdx || scanState.status === 'completed';
              const isActive = idx === currentStageIdx && scanState.status !== 'completed';

              return (
                <div
                  key={stage.key}
                  className={`stage-row ${isDone ? 'is-done' : ''} ${isActive ? 'is-active' : ''}`}
                >
                  <div className="stage-icon">
                    {isDone ? (
                      <CheckCircle2 size={18} />
                    ) : isActive ? (
                      <Loader2 size={18} className="animate-spin" />
                    ) : (
                      <Circle size={18} />
                    )}
                  </div>
                  <div className="stage-info">
                    <div className="stage-label">{stage.label}</div>
                    <div className="stage-detail">{stage.detail}</div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <div className="loading-footer">
          {typeof scanState.pages_scanned === 'number' && scanState.pages_scanned > 0 && !error && (
            <span className="pages-counter mono">
              Pages discovered &amp; scanned: {scanState.pages_scanned} / 10
            </span>
          )}
          <div className="loading-actions">
            <Link to="/" className="btn btn-secondary">
              <ArrowLeft size={15} />
              Back to Scanner
            </Link>
            {error && (
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => {
                  setError('');
                  pollStatus();
                }}
              >
                Retry Status Check
              </button>
            )}
          </div>
        </div>
      </Motion.div>
    </div>
  );
}
