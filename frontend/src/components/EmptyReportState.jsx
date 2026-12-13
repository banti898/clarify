import { Link } from 'react-router-dom';
import { motion as Motion } from 'motion/react';
import { Globe, AlertCircle, ArrowRight } from 'lucide-react';
import { usePrefersReducedMotion } from '../hooks/usePrefersReducedMotion';
import './components.css';

export default function EmptyReportState({
  title = 'No Audit Report Loaded',
  description = 'Enter a publicly accessible website URL on the Scanner page to run a live SEO, Performance, Security, and Accessibility audit.',
  isError = false,
  onRetry,
}) {
  const reducedMotion = usePrefersReducedMotion();

  return (
    <div className="container">
      <Motion.div
        className="surface-card empty-state-card"
        initial={reducedMotion ? false : { opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: reducedMotion ? 0 : 0.45, ease: [0.22, 1, 0.36, 1] }}
      >
        <div className={`empty-state-icon ${isError ? 'is-error' : ''}`}>
          {isError ? <AlertCircle size={26} /> : <Globe size={26} />}
        </div>
        <h2 className="empty-state-title">{title}</h2>
        <p className="empty-state-desc">{description}</p>
        <div className="empty-state-actions">
          <Link to="/" className="btn btn-primary">
            Run New Website Audit
            <ArrowRight size={16} />
          </Link>
          {onRetry && (
            <button type="button" className="btn btn-secondary" onClick={onRetry}>
              Retry Connection
            </button>
          )}
        </div>
      </Motion.div>
    </div>
  );
}
