import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { motion as Motion } from 'motion/react';
import {
  CheckCircle2,
  Minus,
  ArrowUpRight,
  IndianRupee,
  CalendarClock,
  Layers,
  Check,
  X,
} from 'lucide-react';
import WebGLShaderCanvas from '../components/WebGLShaderCanvas';
import { SplitFlipHeading } from '../components/SplitFlipText';
import PaymentGatewayModal from '../components/PaymentGatewayModal';
import { usePrefersReducedMotion } from '../hooks/usePrefersReducedMotion';
import './PricingPage.css';

gsap.registerPlugin(ScrollTrigger);

const PRICING_PLANS = [
  {
    id: 'starter',
    name: 'Starter',
    dotTone: 'neutral',
    badge: 'Live Today',
    description: 'Open SEO & Core Web Vitals checks for personal sites.',
    monthlyPrice: 0,
    yearlyPrice: 0,
    quotaValue: '10 pages / scan',
    ctaLabel: 'Start Free Audit',
    ctaNote: 'No sign-up or card required',
    isFree: true,
    perks: [
      'Live SEO metadata, links & heading checks',
      'Core Web Vitals (LCP, FCP, CLS, TBT)',
      'One-click PDF, JSON & Email export',
    ],
    checklist: [
      { label: 'SEO, Meta & Crawlability Audits', included: true },
      { label: 'Core Web Vitals (LCP, FCP, CLS, TBT)', included: true },
      { label: 'PDF, JSON & Email Reports', included: true },
      { label: 'Security Headers & TLS Suite', included: false },
      { label: 'WCAG Contrast & Accessibility', included: false },
      { label: 'Scheduled Re-Scans & Team Seats', included: false },
    ],
  },
  {
    id: 'growth',
    name: 'Growth',
    dotTone: 'teal',
    badge: 'Indie & Dev',
    description: 'Built for freelancers & teams shipping weekly releases.',
    monthlyPrice: 799,
    yearlyPrice: 639,
    quotaValue: '50 pages / scan',
    ctaLabel: 'Choose Growth',
    ctaNote: 'Major release tier · Preview checkout',
    isFree: false,
    perks: [
      'Everything in Starter, plus:',
      'TLS handshake & HTTP security header suite',
      'Core WCAG contrast & ARIA checks',
      '30-day saved audit history',
    ],
    checklist: [
      { label: 'SEO, Meta & Crawlability Audits', included: true },
      { label: 'Core Web Vitals (LCP, FCP, CLS, TBT)', included: true },
      { label: 'PDF, JSON & Email Reports', included: true },
      { label: 'Security Headers & TLS Suite', included: true },
      { label: 'WCAG Contrast & Accessibility', included: true },
      { label: 'Scheduled Re-Scans & Team Seats', included: false },
    ],
  },
  {
    id: 'pro-scale',
    name: 'Pro Scale',
    dotTone: 'vibrant',
    badge: 'Popular',
    description: 'Complete 4-pillar site governance & monitoring.',
    monthlyPrice: 1999,
    yearlyPrice: 1599,
    quotaValue: '250 pages / scan',
    ctaLabel: 'Unlock Pro Scale',
    ctaNote: 'Major release flagship · Preview checkout',
    isFree: false,
    featured: true,
    perks: [
      'Everything in Growth, plus:',
      'Full 4-pillar weighted scoring & fixes',
      'Scheduled daily & weekly re-scans',
      'White-label PDF reports & 5 team seats',
    ],
    checklist: [
      { label: 'SEO, Meta & Crawlability Audits', included: true },
      { label: 'Core Web Vitals (LCP, FCP, CLS, TBT)', included: true },
      { label: 'White-Label PDF, JSON & Email', included: true },
      { label: 'Security Headers & TLS Suite', included: true },
      { label: 'Full WCAG Contrast & A11y Suite', included: true },
      { label: 'Daily Re-Scans & 5 Team Seats', included: true },
    ],
  },
  {
    id: 'enterprise',
    name: 'Enterprise',
    dotTone: 'emerald',
    badge: 'Agencies',
    description: 'High-volume auditing, CI/CD gates & dedicated SLA.',
    monthlyPrice: 5999,
    yearlyPrice: 4799,
    quotaValue: 'Unlimited routes',
    ctaLabel: 'Select Enterprise',
    ctaNote: 'Major release custom scale · Preview',
    isFree: false,
    perks: [
      'Everything in Pro Scale, plus:',
      'Unlimited seats & role access control',
      'CI/CD webhook & regression diff gates',
      '12-month telemetry retention archive',
    ],
    checklist: [
      { label: 'Unlimited Multi-Page Crawling', included: true },
      { label: 'Core Web Vitals (LCP, FCP, CLS, TBT)', included: true },
      { label: 'White-Label PDF & API Webhooks', included: true },
      { label: 'Security Headers & TLS Suite', included: true },
      { label: 'Full WCAG + Custom Rule Gates', included: true },
      { label: 'Hourly Re-Scans & Unlimited Seats', included: true },
    ],
  },
];

const MATRIX_CATEGORIES = [
  { id: 'all', label: 'All Capabilities' },
  { id: 'crawl', label: 'Crawling & Speed' },
  { id: 'security', label: 'Security & A11y' },
  { id: 'team', label: 'Team & Exports' },
];

const COMPARISON_ROWS = [
  {
    category: 'crawl',
    feature: 'Pages crawled per scan',
    note: 'Same-origin internal URL discovery depth',
    values: ['10 pages', '50 pages', '250 pages', 'Unlimited'],
  },
  {
    category: 'crawl',
    feature: 'SEO & metadata rule engine',
    note: 'Titles, meta tags, canonicals, structured headings',
    values: [true, true, true, true],
  },
  {
    category: 'crawl',
    feature: 'Headless Core Web Vitals',
    note: 'Real LCP, CLS & INP measurement pass',
    values: [true, true, true, true],
  },
  {
    category: 'crawl',
    feature: 'Scheduled automated re-scans',
    note: 'Recurring daily or weekly drift detection',
    values: [false, 'Weekly', 'Daily', 'Hourly'],
  },
  {
    category: 'security',
    feature: 'Security headers & TLS inspection',
    note: 'CSP, HSTS, X-Frame-Options & mixed content checks',
    values: [false, true, true, true],
  },
  {
    category: 'security',
    feature: 'Accessibility & WCAG conformance',
    note: 'Contrast ratios, landmarks, keyboard focus & alt rules',
    values: [false, 'Core', 'Full Suite', 'Full + Custom'],
  },
  {
    category: 'team',
    feature: 'PDF & JSON downloadable reports',
    note: 'Clean developer-ready diagnostic exports',
    values: [true, true, 'White-label', 'White-label'],
  },
  {
    category: 'team',
    feature: 'Email delivery & alert webhooks',
    note: 'Direct SMTP report dispatch & Slack alerts',
    values: ['SMTP', 'SMTP', 'SMTP + Alerts', 'API + Webhooks'],
  },
  {
    category: 'team',
    feature: 'Team workspace members',
    note: 'Shared dashboard & audit archive access',
    values: ['1 user', '2 users', '5 seats', 'Unlimited'],
  },
];

const TRUST_HIGHLIGHTS = [
  {
    icon: IndianRupee,
    title: 'Native INR Pricing',
    desc: 'Every tier is billed in Indian Rupees (₹) via UPI, RuPay, cards, or netbanking.',
  },
  {
    icon: CalendarClock,
    title: 'Zero Lock-In Contracts',
    desc: 'Upgrade, pause, or switch between Monthly and Yearly cycles cleanly at any renewal.',
  },
  {
    icon: Layers,
    title: 'Open Core Today',
    desc: 'Live SEO & Performance scans work immediately while paid SaaS tiers preview Major Release tools.',
  },
];

const PRICING_FAQS = [
  {
    q: 'What works right now without paying?',
    a: 'All SEO checks, Performance heuristics, Headless Core Web Vitals (LCP, CLS, INP), PDF/JSON exports, and SMTP report emails are active today on the Starter plan.',
  },
  {
    q: 'Why do paid plans show a preview modal?',
    a: 'Live billing, user accounts, Security, and Accessibility engines launch in the Major Release. You can preview the interactive UPI/Card checkout flow directly from any paid card.',
  },
  {
    q: 'Are GST and Indian payment methods included?',
    a: 'Yes. Displayed prices are in INR (₹) excluding 18% GST, with native support for UPI IDs, Indian debit/credit cards, and corporate netbanking at launch.',
  },
];

function formatINR(amount) {
  if (amount === 0) return '₹0';
  return `₹${Number(amount).toLocaleString('en-IN')}`;
}

export default function PricingPage() {
  const navigate = useNavigate();
  const pageRef = useRef(null);
  const reducedMotion = usePrefersReducedMotion();

  const [billingCycle, setBillingCycle] = useState('yearly');
  const [matrixFilter, setMatrixFilter] = useState('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedPlan, setSelectedPlan] = useState(null);
  const [previewUnlockedPlan, setPreviewUnlockedPlan] = useState('');

  const filteredRows = useMemo(() => {
    if (matrixFilter === 'all') return COMPARISON_ROWS;
    return COMPARISON_ROWS.filter((row) => row.category === matrixFilter);
  }, [matrixFilter]);

  useEffect(() => {
    if (reducedMotion || !pageRef.current) return undefined;

    const ctx = gsap.context(() => {
      gsap.from('.pricing-card-anim', {
        y: 26,
        opacity: 0,
        duration: 0.6,
        stagger: 0.08,
        ease: 'power3.out',
        force3D: true,
        clearProps: 'transform,opacity',
        scrollTrigger: {
          trigger: '.pricing-cards-grid',
          start: 'top 86%',
          once: true,
        },
      });

      gsap.from('.pricing-detail-reveal', {
        y: 20,
        opacity: 0,
        duration: 0.52,
        stagger: 0.07,
        ease: 'power3.out',
        force3D: true,
        clearProps: 'transform,opacity',
        scrollTrigger: {
          trigger: '.pricing-details-section',
          start: 'top 84%',
          once: true,
        },
      });
    }, pageRef);

    return () => ctx.revert();
  }, [reducedMotion]);

  const handlePlanSelect = (plan) => {
    if (plan.isFree) {
      navigate('/');
      return;
    }
    setSelectedPlan(plan);
    setModalOpen(true);
  };

  const renderMatrixValue = (val) => {
    if (val === true) {
      return (
        <span className="matrix-cell-yes" aria-label="Included">
          <Check size={17} strokeWidth={2.5} />
        </span>
      );
    }
    if (val === false) {
      return (
        <span className="matrix-cell-no" aria-label="Not included">
          <Minus size={16} />
        </span>
      );
    }
    return <span className="matrix-cell-text">{val}</span>;
  };

  return (
    <div className="pricing-page" ref={pageRef}>
      {/* Animated GLSL Shader Gradient Band + 4 Plan Cards */}
      <section className="pricing-shader-stage">
        <WebGLShaderCanvas variant="pricing" className="pricing-webgl-bg" />
        <div className="pricing-shader-grid-overlay" aria-hidden="true" />

        <div className="container pricing-stage-inner">
          <header className="pricing-hero-header">
            <SplitFlipHeading
              as="h1"
              className="pricing-title"
              text="Plans built for"
              accentText="crystal clarity."
            />

            <p className="pricing-subtitle">
              Start auditing live websites at zero cost with open SEO &amp; Core Web Vitals checks,
              or preview our Major Release plans for full security, WCAG, and scheduled monitoring.
            </p>

            <div className="pricing-controls">
              <div className="billing-toggle-shell" role="group" aria-label="Billing cycle">
                <button
                  type="button"
                  className={`billing-toggle-btn ${billingCycle === 'monthly' ? 'active' : ''}`}
                  onClick={() => setBillingCycle('monthly')}
                >
                  {billingCycle === 'monthly' && (
                    <Motion.span
                      layoutId="pricingCyclePill"
                      className="billing-toggle-pill"
                      transition={
                        reducedMotion
                          ? { duration: 0 }
                          : { type: 'spring', stiffness: 420, damping: 32 }
                      }
                    />
                  )}
                  Monthly Billing
                </button>
                <button
                  type="button"
                  className={`billing-toggle-btn ${billingCycle === 'yearly' ? 'active' : ''}`}
                  onClick={() => setBillingCycle('yearly')}
                >
                  {billingCycle === 'yearly' && (
                    <Motion.span
                      layoutId="pricingCyclePill"
                      className="billing-toggle-pill"
                      transition={
                        reducedMotion
                          ? { duration: 0 }
                          : { type: 'spring', stiffness: 420, damping: 32 }
                      }
                    />
                  )}
                  Yearly Billing
                  <span className="billing-save-badge">Save 20%</span>
                </button>
              </div>

              <span className="pricing-currency-note">
                All prices in Indian Rupees (₹ INR) · Excl. 18% GST
              </span>
            </div>
          </header>

          {previewUnlockedPlan && (
            <div className="pricing-preview-banner" role="status">
              <CheckCircle2 size={16} />
              <span>
                {previewUnlockedPlan} tier selected in preview mode — live payment processing arrives
                with the Major Release.
              </span>
            </div>
          )}

          {/* 4 Plan Cards */}
          <div className="pricing-cards-grid">
            {PRICING_PLANS.map((plan) => {
              const currentPrice =
                billingCycle === 'yearly' ? plan.yearlyPrice : plan.monthlyPrice;
              const showStrike = !plan.isFree && billingCycle === 'yearly';

              return (
                <article
                  key={plan.id}
                  className={`pricing-card pricing-card-anim ${plan.featured ? 'featured' : ''}`}
                >
                  <div className="plan-top-shell">
                    <div className="plan-showcase-well">
                      {plan.featured && <div className="plan-pixel-shimmer" aria-hidden="true" />}

                      <div className="plan-tier-header">
                        <span className="plan-tier-label mono">
                          <i className={`plan-tier-dot is-${plan.dotTone}`} aria-hidden="true" />
                          {plan.name.toUpperCase()}
                        </span>
                        <span className="plan-depth-pill mono">{plan.quotaValue}</span>
                      </div>

                      <div className="plan-price-row">
                        <span className="plan-price-amount">{formatINR(currentPrice)}</span>
                        <span className="plan-price-period">
                          {plan.isFree ? '/ forever' : '/ month'}
                        </span>
                        {showStrike && (
                          <span className="plan-price-strike">{formatINR(plan.monthlyPrice)}</span>
                        )}
                      </div>
                    </div>

                    <p className="plan-desc">{plan.description}</p>

                    <button
                      type="button"
                      className={`btn plan-cta-btn ${
                        plan.featured
                          ? 'btn-vibrant'
                          : plan.isFree
                            ? 'btn-secondary'
                            : 'plan-cta-outline'
                      }`}
                      onClick={() => handlePlanSelect(plan)}
                    >
                      <span>{plan.ctaLabel}</span>
                      <ArrowUpRight size={15} />
                    </button>
                  </div>

                  <div className="plan-checklist-zone">
                    <ul className="plan-features-list">
                      {plan.checklist.map((item) => (
                        <li
                          key={item.label}
                          className={`plan-feature-item ${
                            item.included ? 'is-included' : 'is-excluded'
                          }`}
                        >
                          <span className="plan-feature-circle" aria-hidden="true">
                            {item.included ? (
                              <Check size={11} strokeWidth={3} />
                            ) : (
                              <X size={11} strokeWidth={2.5} />
                            )}
                          </span>
                          <span>{item.label}</span>
                        </li>
                      ))}
                    </ul>
                    <div className="plan-cta-sub">{plan.ctaNote}</div>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* Feature Matrix & Billing Trust Section */}
      <section className="pricing-details-section container">
        <div className="pricing-trust-strip">
          {TRUST_HIGHLIGHTS.map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.title} className="trust-pill-card pricing-detail-reveal">
                <div className="trust-pill-icon" aria-hidden="true">
                  <Icon size={19} />
                </div>
                <div>
                  <div className="trust-pill-title">{item.title}</div>
                  <p className="trust-pill-desc">{item.desc}</p>
                </div>
              </div>
            );
          })}
        </div>

        <div className="matrix-header-bar pricing-detail-reveal">
          <div>
            <h2 className="matrix-heading">Compare every capability</h2>
            <p className="matrix-subheading">
              Side-by-side breakdown across Minor Project live tools and Major Release tiers.
            </p>
          </div>

          <div className="matrix-filter-row" role="tablist" aria-label="Capability categories">
            {MATRIX_CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                role="tab"
                aria-selected={matrixFilter === cat.id}
                className={`matrix-filter-btn ${matrixFilter === cat.id ? 'active' : ''}`}
                onClick={() => setMatrixFilter(cat.id)}
              >
                {cat.label}
              </button>
            ))}
          </div>
        </div>

        <div className="matrix-card pricing-detail-reveal">
          <div className="matrix-table-scroll">
            <table className="matrix-table">
              <thead>
                <tr>
                  <th>Capability</th>
                  <th>Starter</th>
                  <th>Growth</th>
                  <th className="featured-col">Pro Scale</th>
                  <th>Enterprise</th>
                </tr>
              </thead>
              <tbody>
                {filteredRows.map((row) => (
                  <tr key={row.feature}>
                    <td>
                      <span className="matrix-feature-name">{row.feature}</span>
                      <span className="matrix-feature-note">{row.note}</span>
                    </td>
                    <td>{renderMatrixValue(row.values[0])}</td>
                    <td>{renderMatrixValue(row.values[1])}</td>
                    <td className="featured-col">{renderMatrixValue(row.values[2])}</td>
                    <td>{renderMatrixValue(row.values[3])}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="pricing-faq-grid">
          {PRICING_FAQS.map((faq) => (
            <div key={faq.q} className="pricing-faq-card pricing-detail-reveal">
              <h3 className="pricing-faq-q">{faq.q}</h3>
              <p className="pricing-faq-a">{faq.a}</p>
            </div>
          ))}
        </div>
      </section>

      <PaymentGatewayModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        selectedPlan={selectedPlan}
        initialCycle={billingCycle}
        onPreviewUnlock={() => {
          setPreviewUnlockedPlan(selectedPlan?.name || 'Pro Scale');
          setModalOpen(false);
        }}
      />
    </div>
  );
}
