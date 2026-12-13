import { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion as Motion, AnimatePresence } from 'motion/react';
import { Mail, X, Loader2, CheckCircle2, AlertCircle } from 'lucide-react';
import { emailAuditReport, extractApiError } from '../services/auditApi';
import { useScrollLock } from '../hooks/useScrollLock';
import { usePrefersReducedMotion } from '../hooks/usePrefersReducedMotion';
import './Modals.css';

export default function EmailReportModal({ isOpen, onClose, scanId, targetUrl }) {
  const [email, setEmail] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const reducedMotion = usePrefersReducedMotion();

  useScrollLock(isOpen);

  useEffect(() => {
    if (!isOpen) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const handleSend = useCallback(
    async (e) => {
      e.preventDefault();
      setError('');
      setSuccessMsg('');

      const trimmed = email.trim();
      if (!trimmed || !trimmed.includes('@')) {
        setError('Please enter a valid recipient email address.');
        return;
      }

      setSending(true);
      try {
        const res = await emailAuditReport(scanId, trimmed);
        setSuccessMsg(res?.message || `Report emailed to ${trimmed}.`);
      } catch (err) {
        setError(extractApiError(err));
      } finally {
        setSending(false);
      }
    },
    [email, scanId]
  );

  if (typeof document === 'undefined') return null;

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <Motion.div
          className="modal-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: reducedMotion ? 0 : 0.18 }}
          onClick={onClose}
        >
          <Motion.div
            className="modal-card"
            data-lenis-prevent
            initial={reducedMotion ? { opacity: 1 } : { opacity: 0, y: 18, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 10, scale: 0.97 }}
            transition={{ duration: reducedMotion ? 0 : 0.22 }}
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-labelledby="email-modal-title"
          >
            <div className="modal-header">
              <div className="modal-title-group">
                <span className="modal-icon-badge">
                  <Mail size={19} />
                </span>
                <div>
                  <h3 id="email-modal-title">Email Audit Report</h3>
                  <p className="modal-subtitle">
                    Sends summary &amp; PDF attachment via SMTP for {targetUrl}
                  </p>
                </div>
              </div>
              <button
                type="button"
                className="modal-close-btn"
                onClick={onClose}
                aria-label="Close email modal"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleSend} className="modal-field" style={{ gap: '12px' }}>
              <div className="modal-field">
                <label htmlFor="recipient-email" className="modal-label">
                  Recipient Email Address
                </label>
                <input
                  id="recipient-email"
                  type="email"
                  className="modal-input"
                  placeholder="developer@company.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  disabled={sending}
                  required
                />
              </div>

              {error && (
                <div className="modal-alert is-error" role="alert">
                  <AlertCircle size={16} style={{ flexShrink: 0, marginTop: 2 }} />
                  <span>{error}</span>
                </div>
              )}

              {successMsg && (
                <div className="modal-alert is-success" role="status">
                  <CheckCircle2 size={16} style={{ flexShrink: 0, marginTop: 2 }} />
                  <span>{successMsg}</span>
                </div>
              )}

              <div className="modal-actions">
                <button type="button" className="btn btn-secondary" onClick={onClose}>
                  Close
                </button>
                <button type="submit" className="btn btn-primary" disabled={sending}>
                  {sending ? (
                    <>
                      <Loader2 size={15} className="animate-spin" />
                      Sending...
                    </>
                  ) : (
                    <>
                      <Mail size={15} />
                      Send PDF Report
                    </>
                  )}
                </button>
              </div>
            </form>
          </Motion.div>
        </Motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
}
