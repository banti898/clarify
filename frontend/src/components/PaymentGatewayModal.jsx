import { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { motion as Motion, AnimatePresence } from 'motion/react';
import {
  Lock,
  X,
  Check,
  CheckCircle2,
  CreditCard,
  Smartphone,
  Building2,
  ShieldCheck,
  ArrowRight,
  User,
} from 'lucide-react';
import ClarifyLogo from './ClarifyLogo';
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

const BANK_OPTIONS = [
  'HDFC Bank',
  'ICICI Bank',
  'State Bank of India',
  'Axis Bank',
  'Kotak Mahindra Bank',
];

const UPI_APPS = [
  { label: 'GPay', handle: '@okicici' },
  { label: 'PhonePe', handle: '@ybl' },
  { label: 'Paytm', handle: '@paytm' },
];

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
  const [cardHolder, setCardHolder] = useState('clarify Member');
  const [cardNumber, setCardNumber] = useState('4242  ••••  ••••  4242');
  const [expiry, setExpiry] = useState('12/28');
  const [cvc, setCvc] = useState('842');
  const [upiId, setUpiId] = useState('founder@okicici');
  const [bankName, setBankName] = useState('HDFC Bank');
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

  const handleUpiChip = (handle) => {
    const prefix = (upiId.split('@')[0] || 'founder').trim() || 'founder';
    setUpiId(`${prefix}${handle}`);
  };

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
            className="modal-card pay-checkout-shell"
            data-lenis-prevent
            initial={reducedMotion ? { opacity: 1 } : { opacity: 0, y: 18, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 10, scale: 0.98 }}
            transition={{ duration: reducedMotion ? 0 : 0.22 }}
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-labelledby="pay-modal-title"
          >
            {/* Left Branded Plan Summary */}
            <aside className="pay-summary-panel">
              <div className="pay-summary-top">
                <div className="pay-brand-row">
                  <ClarifyLogo size={32} theme="dark" />
                  <span className="pay-plan-pill mono">{plan.name.toUpperCase()}</span>
                </div>

                <div className="pay-price-block">
                  <div className="pay-price-row">
                    <span className="pay-price-amount">{formatINR(activePrice)}</span>
                    <span className="pay-price-unit">/ month</span>
                  </div>
                  <p className="pay-price-caption">
                    {cycle === 'yearly'
                      ? 'Billed annually · 20% yearly savings applied'
                      : 'Flexible monthly billing · Cancel anytime'}
                  </p>
                </div>

                <div className="pay-cycle-toggle" role="group" aria-label="Billing cycle">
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

                <ul className="pay-perks-list">
                  {perks.map((perk) => (
                    <li key={perk} className="pay-perk-line">
                      <span className="pay-perk-check" aria-hidden="true">
                        <Check size={12} strokeWidth={3} />
                      </span>
                      <span>{perk}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="pay-summary-footer">
                <ShieldCheck size={15} className="pay-summary-shield" />
                <span>
                  UI preview checkout.{' '}
                  <Link to="/pricing" onClick={onClose} className="pay-compare-link">
                    Compare all plans
                  </Link>
                </span>
              </div>
            </aside>

            {/* Right Modern Checkout Form */}
            <div className="pay-checkout-panel">
              <div className="pay-checkout-head">
                <div className="pay-checkout-title-wrap">
                  <ClarifyLogo size={34} theme="light" showWordmark={false} />
                  <div>
                    <h3 id="pay-modal-title">Upgrade to clarify {plan.name}</h3>
                    <p className="modal-subtitle">
                      Unlock Security, Accessibility &amp; Monitoring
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

              <div className="pay-method-tabs" role="tablist" aria-label="Payment Method">
                <button
                  type="button"
                  role="tab"
                  aria-selected={method === 'card'}
                  className={`pay-method-tab ${method === 'card' ? 'is-active' : ''}`}
                  onClick={() => setMethod('card')}
                >
                  <CreditCard size={14} /> Card
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={method === 'upi'}
                  className={`pay-method-tab ${method === 'upi' ? 'is-active' : ''}`}
                  onClick={() => setMethod('upi')}
                >
                  <Smartphone size={14} /> UPI
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={method === 'bank'}
                  className={`pay-method-tab ${method === 'bank' ? 'is-active' : ''}`}
                  onClick={() => setMethod('bank')}
                >
                  <Building2 size={14} /> NetBanking
                </button>
              </div>

              <form onSubmit={handleCheckout} className="pay-form-body">
                {method === 'card' && (
                  <>
                    <div className="modal-field">
                      <label className="modal-label" htmlFor="pay-card-holder">
                        Name on Card
                      </label>
                      <div className="pay-input-wrap">
                        <User size={15} className="pay-input-icon" aria-hidden="true" />
                        <input
                          id="pay-card-holder"
                          className="modal-input pay-input-with-icon"
                          value={cardHolder}
                          onChange={(e) => setCardHolder(e.target.value)}
                          placeholder="Full name"
                        />
                      </div>
                    </div>

                    <div className="modal-field">
                      <label className="modal-label" htmlFor="pay-card-num">
                        Card Number
                      </label>
                      <div className="pay-input-wrap">
                        <CreditCard size={15} className="pay-input-icon" aria-hidden="true" />
                        <input
                          id="pay-card-num"
                          className="modal-input pay-input-with-icon pay-input-with-badge mono"
                          value={cardNumber}
                          onChange={(e) => setCardNumber(e.target.value)}
                        />
                        <span className="pay-card-brand mono" aria-hidden="true">
                          VISA
                        </span>
                      </div>
                    </div>

                    <div className="pay-two-col">
                      <div className="modal-field">
                        <label className="modal-label" htmlFor="pay-exp">
                          Expiry Date
                        </label>
                        <input
                          id="pay-exp"
                          className="modal-input mono"
                          value={expiry}
                          onChange={(e) => setExpiry(e.target.value)}
                          placeholder="MM/YY"
                        />
                      </div>
                      <div className="modal-field">
                        <label className="modal-label" htmlFor="pay-cvc">
                          Security Code (CVC)
                        </label>
                        <input
                          id="pay-cvc"
                          className="modal-input mono"
                          value={cvc}
                          onChange={(e) => setCvc(e.target.value)}
                          placeholder="123"
                        />
                      </div>
                    </div>
                  </>
                )}

                {method === 'upi' && (
                  <div className="modal-field">
                    <label className="modal-label" htmlFor="pay-upi">
                      UPI Virtual Payment Address
                    </label>
                    <div className="pay-input-wrap">
                      <Smartphone size={15} className="pay-input-icon" aria-hidden="true" />
                      <input
                        id="pay-upi"
                        className="modal-input pay-input-with-icon mono"
                        value={upiId}
                        onChange={(e) => setUpiId(e.target.value)}
                        placeholder="yourname@okaxis"
                      />
                    </div>
                    <div className="pay-upi-chips" role="group" aria-label="Quick UPI handles">
                      {UPI_APPS.map((app) => (
                        <button
                          key={app.label}
                          type="button"
                          className={`pay-upi-chip ${
                            upiId.endsWith(app.handle) ? 'is-selected' : ''
                          }`}
                          onClick={() => handleUpiChip(app.handle)}
                        >
                          {app.label}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {method === 'bank' && (
                  <div className="modal-field">
                    <label className="modal-label" htmlFor="pay-bank">
                      Select Your Bank
                    </label>
                    <select
                      id="pay-bank"
                      className="modal-input"
                      value={bankName}
                      onChange={(e) => setBankName(e.target.value)}
                    >
                      {BANK_OPTIONS.map((bank) => (
                        <option key={bank} value={bank}>
                          {bank}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div className="pay-preview-note">
                  <Lock size={13} aria-hidden="true" />
                  <span>
                    Major Project billing preview — click below to unlock Pro features for this session.
                  </span>
                </div>

                {unlockedMsg && (
                  <div className="modal-alert is-success" role="status">
                    <CheckCircle2 size={16} />
                    <span>{plan.name} preview unlocked for this session!</span>
                  </div>
                )}

                <div className="pay-submit-row">
                  <button type="button" className="btn btn-secondary" onClick={onClose}>
                    Cancel
                  </button>
                  <button type="submit" className="btn btn-vibrant pay-submit-btn">
                    <span>Unlock {plan.name} · {formatINR(activePrice)}/mo</span>
                    <ArrowRight size={15} />
                  </button>
                </div>
              </form>
            </div>
          </Motion.div>
        </Motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
}
