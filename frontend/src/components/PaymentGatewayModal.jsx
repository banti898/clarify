import { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { motion as Motion, AnimatePresence } from 'motion/react';
import {
  Lock,
  X,
  CheckCircle2,
  CreditCard,
  Smartphone,
  Building2,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { useScrollLock } from '../hooks/useScrollLock';
import { usePrefersReducedMotion } from '../hooks/usePrefersReducedMotion';
import './Modals.css';

const DEFAULT_PLAN = {
  name: 'Pro Scale',
  monthlyPrice: 1999,
  yearlyPrice: 1599,
  perks: [
    'Full Security Header & TLS Audit',
    'WCAG Contrast & Accessibility Suite',
    'Up to 250 Pages + Scheduled Re-Scans',
    'Team Workspaces & Regression Alerts',
  ],
};

function formatINR(amount) {
  return `₹${Number(amount).toLocaleString('en-IN')}`;
}

export default function PaymentGatewayModal({
  isOpen,
  onClose,
  onPreviewUnlock,
  selectedPlan = null,
  initialCycle = 'monthly',
}) {
  const plan = selectedPlan || DEFAULT_PLAN;
  const [cycle, setCycle] = useState(initialCycle);
  const [method, setMethod] = useState('card');
  const [cardNumber, setCardNumber] = useState('4242 •••• •••• 4242');
  const [expiry, setExpiry] = useState('12/28');
  const [cvc, setCvc] = useState('842');
  const [upiId, setUpiId] = useState('founder@okaxis');
  const [unlockedMsg, setUnlockedMsg] = useState(false);
  const reducedMotion = usePrefersReducedMotion();

  useEffect(() => {
    if (isOpen) {
      setCycle(initialCycle);
      setUnlockedMsg(false);
    }
  }, [isOpen, initialCycle]);

  useScrollLock(isOpen);

  useEffect(() => {
    if (!isOpen) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const activePrice = cycle === 'monthly' ? plan.monthlyPrice : plan.yearlyPrice;
  const perks = plan.perks || DEFAULT_PLAN.perks;

  const handleCheckout = useCallback(
    (e) => {
      e.preventDefault();
      setUnlockedMsg(true);
      setTimeout(() => {
        onPreviewUnlock?.();
        onClose();
        setUnlockedMsg(false);
      }, reducedMotion ? 100 : 750);
    },
    [onClose, onPreviewUnlock, reducedMotion]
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
            className="modal-card is-wide"
            data-lenis-prevent
            initial={reducedMotion ? { opacity: 1 } : { opacity: 0, y: 20, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 12, scale: 0.97 }}
            transition={{ duration: reducedMotion ? 0 : 0.24 }}
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-labelledby="pay-modal-title"
          >
            <div className="modal-header">
              <div className="modal-title-group">
                <span className="modal-icon-badge is-vibrant">
                  <Sparkles size={19} />
                </span>
                <div>
                  <h3 id="pay-modal-title">Upgrade to clarify {plan.name}</h3>
                  <p className="modal-subtitle">
                    Unlock Security Configuration, Accessibility Audits &amp; SaaS Monitoring
                  </p>
                </div>
              </div>
              <button
                type="button"
                className="modal-close-btn"
                onClick={onClose}
                aria-label="Close payment gateway modal"
              >
                <X size={16} />
              </button>
            </div>

            <div className="pay-plan-banner">
              <div>
                <div style={{ fontSize: '0.74rem', color: '#91ffa9', fontWeight: 700 }}>
                  {plan.name.toUpperCase()} PLAN
                </div>
                <div className="pay-price">
                  {formatINR(activePrice)}
                  <span> / month</span>
                </div>
              </div>
              <div className="pay-cycle-toggle">
                <button
                  type="button"
                  className={`pay-cycle-btn ${cycle === 'monthly' ? 'is-active' : ''}`}
                  onClick={() => setCycle('monthly')}
                >
                  Monthly
                </button>
                <button
                  type="button"
                  className={`pay-cycle-btn ${cycle === 'yearly' ? 'is-active' : ''}`}
                  onClick={() => setCycle('yearly')}
                >
                  Yearly (-20%)
                </button>
              </div>
            </div>

            <div className="pay-perks-grid">
              {perks.map((perk) => (
                <div key={perk} className="pay-perk-item">
                  <CheckCircle2 size={15} />
                  <span>{perk}</span>
                </div>
              ))}
            </div>

            <div className="pay-method-tabs" role="tablist" aria-label="Payment Method">
              <button
                type="button"
                className={`pay-method-tab ${method === 'card' ? 'is-active' : ''}`}
                onClick={() => setMethod('card')}
              >
                <CreditCard size={14} /> Card
              </button>
              <button
                type="button"
                className={`pay-method-tab ${method === 'upi' ? 'is-active' : ''}`}
                onClick={() => setMethod('upi')}
              >
                <Smartphone size={14} /> UPI
              </button>
              <button
                type="button"
                className={`pay-method-tab ${method === 'bank' ? 'is-active' : ''}`}
                onClick={() => setMethod('bank')}
              >
                <Building2 size={14} /> NetBanking
              </button>
            </div>

            <form onSubmit={handleCheckout} className="modal-field" style={{ gap: '12px' }}>
              {method === 'card' && (
                <>
                  <div className="modal-field">
                    <label className="modal-label" htmlFor="pay-card-num">Card Number</label>
                    <input
                      id="pay-card-num"
                      className="modal-input mono"
                      value={cardNumber}
                      onChange={(e) => setCardNumber(e.target.value)}
                    />
                  </div>
                  <div className="pay-two-col">
                    <div className="modal-field">
                      <label className="modal-label" htmlFor="pay-exp">Expiry</label>
                      <input
                        id="pay-exp"
                        className="modal-input mono"
                        value={expiry}
                        onChange={(e) => setExpiry(e.target.value)}
                      />
                    </div>
                    <div className="modal-field">
                      <label className="modal-label" htmlFor="pay-cvc">CVC</label>
                      <input
                        id="pay-cvc"
                        className="modal-input mono"
                        value={cvc}
                        onChange={(e) => setCvc(e.target.value)}
                      />
                    </div>
                  </div>
                </>
              )}

              {method === 'upi' && (
                <div className="modal-field">
                  <label className="modal-label" htmlFor="pay-upi">UPI Virtual Payment Address</label>
                  <input
                    id="pay-upi"
                    className="modal-input mono"
                    value={upiId}
                    onChange={(e) => setUpiId(e.target.value)}
                  />
                </div>
              )}

              {method === 'bank' && (
                <div className="modal-field">
                  <label className="modal-label" htmlFor="pay-bank">Select Bank</label>
                  <select id="pay-bank" className="modal-input">
                    <option>HDFC Bank</option>
                    <option>ICICI Bank</option>
                    <option>State Bank of India</option>
                    <option>Axis Bank</option>
                  </select>
                </div>
              )}

              <div className="modal-alert is-info">
                <ShieldCheck size={16} style={{ flexShrink: 0, marginTop: 2 }} />
                <span>
                  <strong>UI Checkout Preview:</strong> Payment gateway billing backend will be
                  completed in the Major Project.{' '}
                  <Link
                    to="/pricing"
                    onClick={onClose}
                    style={{ textDecoration: 'underline', fontWeight: 600 }}
                  >
                    Compare all 4 plans
                  </Link>
                </span>
              </div>

              {unlockedMsg && (
                <div className="modal-alert is-success">
                  <CheckCircle2 size={16} />
                  <span>{plan.name} preview unlocked for this session!</span>
                </div>
              )}

              <div className="modal-actions">
                <button type="button" className="btn btn-secondary" onClick={onClose}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-vibrant">
                  <Lock size={15} />
                  Unlock {plan.name} ({formatINR(activePrice)}/mo)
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
