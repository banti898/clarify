import { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { motion as Motion, AnimatePresence } from 'motion/react';
import { useTheme } from 'next-themes';
import {
  X,
  Check,
  CheckCircle2,
  CreditCard,
  Smartphone,
  Building2,
  ArrowRight,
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
  const [cardHolder, setCardHolder] = useState('Banti Kumar');
  const [cardNumber, setCardNumber] = useState('4242 4242 4242 4242');
  const [expiry, setExpiry] = useState('12 / 28');
  const [cvc, setCvc] = useState('842');
  const [upiId, setUpiId] = useState('founder@okicici');
  const [bankName, setBankName] = useState('HDFC Bank');
  const [unlockedMsg, setUnlockedMsg] = useState(false);
  const reducedMotion = usePrefersReducedMotion();
  const { resolvedTheme } = useTheme();
  const logoTheme = resolvedTheme === 'dark' ? 'dark' : 'light';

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
          transition={{ duration: reducedMotion ? 0 : 0.16 }}
          onClick={onClose}
        >
          <Motion.div
            className="modal-card pay-checkout-shell"
            data-lenis-prevent
            initial={reducedMotion ? { opacity: 1 } : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 8 }}
            transition={{ duration: reducedMotion ? 0 : 0.2 }}
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-labelledby="pay-modal-title"
          >
            {/* Left Order Summary */}
            <aside className="pay-summary-panel">
              <div className="pay-summary-top">
                <ClarifyLogo size={30} theme={logoTheme} />

                <div className="pay-summary-heading">
                  <h3 id="pay-modal-title">clarify {plan.name}</h3>
                  <p className="pay-summary-sub">
                    Security headers, accessibility checks &amp; monitoring
                  </p>
                </div>

                <div className="pay-price-block">
                  <div className="pay-price-row">
                    <span className="pay-price-amount">{formatINR(activePrice)}</span>
                    <span className="pay-price-unit">per month</span>
                  </div>
                  <p className="pay-price-caption">
                    {cycle === 'yearly'
                      ? `Billed annually (${formatINR(activePrice * 12)}/yr · 20% off)`
                      : 'Billed monthly · Cancel anytime'}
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
                    Yearly · Save 20%
                  </button>
                </div>

                <div className="pay-summary-divider" />

                <ul className="pay-perks-list">
                  {perks.map((perk) => (
                    <li key={perk} className="pay-perk-line">
                      <Check size={14} strokeWidth={2.3} className="pay-perk-icon" aria-hidden="true" />
                      <span>{perk}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="pay-summary-footer">
                <Link to="/pricing" onClick={onClose} className="pay-compare-link">
                  Compare all plans
                  <ArrowRight size={13} />
                </Link>
              </div>
            </aside>

            {/* Right Payment Form */}
            <div className="pay-checkout-panel">
              <div className="pay-checkout-head">
                <div>
                  <h4 className="pay-form-heading">Payment details</h4>
                  <p className="pay-form-sub">Choose how you&apos;d like to preview checkout</p>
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
                        Cardholder name
                      </label>
                      <input
                        id="pay-card-holder"
                        className="pay-input"
                        value={cardHolder}
                        onChange={(e) => setCardHolder(e.target.value)}
                        placeholder="Full name on card"
                      />
                    </div>

                    <div className="modal-field">
                      <label className="modal-label" htmlFor="pay-card-num">
                        Card information
                      </label>
                      <div className="pay-card-group">
                        <div className="pay-card-num-row">
                          <input
                            id="pay-card-num"
                            className="pay-grouped-input mono"
                            value={cardNumber}
                            onChange={(e) => setCardNumber(e.target.value)}
                            placeholder="1234 1234 1234 1234"
                          />
                          <span className="pay-card-brands mono" aria-hidden="true">
                            VISA · RuPay
                          </span>
                        </div>
                        <div className="pay-card-split-row">
                          <input
                            id="pay-exp"
                            aria-label="Expiry date"
                            className="pay-grouped-input mono"
                            value={expiry}
                            onChange={(e) => setExpiry(e.target.value)}
                            placeholder="MM / YY"
                          />
                          <input
                            id="pay-cvc"
                            aria-label="Security code CVC"
                            className="pay-grouped-input mono"
                            value={cvc}
                            onChange={(e) => setCvc(e.target.value)}
                            placeholder="CVC"
                          />
                        </div>
                      </div>
                    </div>
                  </>
                )}

                {method === 'upi' && (
                  <div className="modal-field">
                    <label className="modal-label" htmlFor="pay-upi">
                      UPI ID
                    </label>
                    <input
                      id="pay-upi"
                      className="pay-input mono"
                      value={upiId}
                      onChange={(e) => setUpiId(e.target.value)}
                      placeholder="yourname@okaxis"
                    />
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
                      Bank name
                    </label>
                    <select
                      id="pay-bank"
                      className="pay-input"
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

                {unlockedMsg && (
                  <div className="modal-alert is-success" role="status">
                    <CheckCircle2 size={16} />
                    <span>{plan.name} preview unlocked for this session.</span>
                  </div>
                )}

                <div className="pay-submit-stack">
                  <button type="submit" className="pay-submit-btn">
                    <span>Unlock {plan.name} · {formatINR(activePrice)}/mo</span>
                    <ArrowRight size={15} />
                  </button>
                  <p className="pay-preview-caption">
                    Session preview only — no real payment is processed in Minor Project mode.
                  </p>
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
