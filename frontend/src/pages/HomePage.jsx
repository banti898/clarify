import { useState, useEffect, useLayoutEffect, useRef, useMemo, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion as Motion } from 'motion/react';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { Flip } from 'gsap/Flip';
import {
  Search,
  Gauge,
  ShieldCheck,
  Eye,
  ArrowRight,
  Globe,
  Sparkles,
  FileText,
  Layers,
  AlertCircle,
  Loader2,
  ArrowUpRight,
} from 'lucide-react';
import WebGLShaderCanvas from '../components/WebGLShaderCanvas';
import HeroDashboardPreview from '../components/HeroDashboardPreview';
import { SplitFlipHeading, SplitWordFlipper } from '../components/SplitFlipText';
import { usePrefersReducedMotion } from '../hooks/usePrefersReducedMotion';
import { startAudit, extractApiError, LAST_SCAN_STORAGE_KEY } from '../services/auditApi';
import './HomePage.css';

gsap.registerPlugin(ScrollTrigger, Flip);

const FEATURES = [
  {
    id: 'seo',
    group: 'Visibility',
    title: 'SEO Analysis',
    weight: '30% Weight',
    icon: Search,
    description:
      'Evaluates title tags, meta descriptions, heading hierarchy, canonical URLs, sitemaps, robots.txt, and internal link integrity.',
    checks: ['Meta & Headings', 'Broken Links', 'Sitemap & Robots', 'Image ALT Tags'],
  },
  {
    id: 'performance',
    group: 'Speed',
    title: 'Performance Metrics',
    weight: '25% Weight',
    icon: Gauge,
    description:
      'Measures HTTP response latency, HTML payload size, compression headers, asset counts, and browser loading telemetry.',
    checks: ['Response Time', 'Payload Size', 'Compression', 'Asset Footprint'],
  },
  {
    id: 'security',
    group: 'Protection',
    title: 'Security Configuration',
    weight: '20% Weight',
    icon: ShieldCheck,
    description:
      'Audits HTTPS enforcement, SSL certificate validity, HTTP-to-HTTPS redirects, and defensive HTTP response headers.',
    checks: ['HTTPS & SSL', 'HSTS & CSP', 'X-Frame-Options', 'Referrer Policy'],
  },
  {
    id: 'accessibility',
    group: 'Inclusivity',
    title: 'Accessibility Audit',
    weight: '25% Weight',
    icon: Eye,
    description:
      'Detects missing form labels, unlabeled buttons, missing HTML lang attributes, semantic structure issues, and contrast checks.',
    checks: ['Form Labels', 'Button Names', 'HTML Lang', 'Semantic Landmarks'],
  },
];

const PILLAR_FILTERS = ['All', 'Visibility', 'Speed', 'Protection', 'Inclusivity'];

const WORKFLOW_STEPS = [
  {
    step: '01',
    icon: Globe,
    title: 'Safe SSRF-Protected Crawling',
    description:
      'Validates the target URL, blocks private or internal IPs, and crawls up to 10 public pages with deep HTML and header inspection.',
  },
  {
    step: '02',
    icon: Layers,
    title: 'Multi-Domain Diagnostics & Scoring',
    description:
      'Runs deterministic checks across SEO, Performance, Security, and Accessibility—never penalizing unmeasured metrics.',
  },
  {
    step: '03',
    icon: Sparkles,
    title: 'Prioritized Guidance & PDF Report',
    description:
      'Translates verified scanner findings into actionable developer fixes, code snippets, and formatted PDF exports.',
  },
];

export default function HomePage({ ready = true }) {
  const [urlInput, setUrlInput] = useState('');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [activeFilter, setActiveFilter] = useState('All');

  const navigate = useNavigate();
  const pageRef = useRef(null);
  const featuresGridRef = useRef(null);
  const flipStateRef = useRef(null);
  const reducedMotion = usePrefersReducedMotion();

  useEffect(() => {
    const el = pageRef.current;
    if (!el || reducedMotion) return undefined;

    const ctx = gsap.context(() => {
      gsap.utils.toArray('.scroll-reveal-block').forEach((block) => {
        gsap.from(block, {
          opacity: 0,
          y: 28,
          duration: 0.65,
          ease: 'power3.out',
          force3D: true,
          clearProps: 'transform,opacity',
          scrollTrigger: {
            trigger: block,
            start: 'top 92%',
            fastScrollEnd: true,
            once: true,
          },
        });
      });

      gsap.from('.workflow-card-reveal', {
        opacity: 0,
        y: 26,
        scale: 0.97,
        duration: 0.6,
        stagger: 0.1,
        ease: 'power3.out',
        force3D: true,
        clearProps: 'transform,opacity',
        scrollTrigger: {
          trigger: '.workflow-grid',
          start: 'top 92%',
          fastScrollEnd: true,
          once: true,
        },
      });
    }, pageRef);

    const refreshId = setTimeout(() => ScrollTrigger.refresh(), 250);

    return () => {
      clearTimeout(refreshId);
      ctx.revert();
    };
  }, [reducedMotion]);

  useLayoutEffect(() => {
    if (!flipStateRef.current || reducedMotion) {
      flipStateRef.current = null;
      return;
    }
    const state = flipStateRef.current;
    flipStateRef.current = null;

    Flip.from(state, {
      duration: 0.48,
      ease: 'power2.inOut',
      stagger: 0.04,
      scale: true,
    });
  }, [activeFilter, reducedMotion]);

  const handleFilterChange = useCallback(
    (nextFilter) => {
      if (nextFilter === activeFilter) return;
      const gridEl = featuresGridRef.current;
      if (gridEl && !reducedMotion) {
        flipStateRef.current = Flip.getState(gridEl.querySelectorAll('.feature-card'));
      }
      setActiveFilter(nextFilter);
    },
    [activeFilter, reducedMotion]
  );

  const normalizeAndValidateUrl = useCallback((raw) => {
    const trimmed = raw.trim();
    if (!trimmed) {
      return { valid: false, error: 'Please enter a website URL to analyze.' };
    }

    const withProtocol = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;

    try {
      const parsed = new URL(withProtocol);
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
        return { valid: false, error: 'Only HTTP and HTTPS protocols are supported.' };
      }
      if (!parsed.hostname || !parsed.hostname.includes('.')) {
        return { valid: false, error: 'Please enter a valid public domain name (e.g., https://example.com).' };
      }
      return { valid: true, url: parsed.toString() };
    } catch {
      return { valid: false, error: 'Invalid URL format. Example: https://example.com' };
    }
  }, []);

  const handleSubmit = useCallback(
    async (e) => {
      e.preventDefault();
      setError('');

      const validation = normalizeAndValidateUrl(urlInput);
      if (!validation.valid) {
        setError(validation.error);
        return;
      }

      setIsSubmitting(true);
      try {
        const data = await startAudit(validation.url);
        if (data?.scan_id) {
          localStorage.setItem(LAST_SCAN_STORAGE_KEY, data.scan_id);
          navigate(`/audit/${data.scan_id}`, { state: { url: validation.url } });
        } else {
          setError('Unexpected response from audit server.');
        }
      } catch (err) {
        setError(extractApiError(err));
      } finally {
        setIsSubmitting(false);
      }
    },
    [navigate, normalizeAndValidateUrl, urlInput]
  );

  const orderedFeatures = useMemo(() => {
    if (activeFilter === 'All') return FEATURES;
    return [...FEATURES].sort((a, b) => {
      if (a.group === activeFilter) return -1;
      if (b.group === activeFilter) return 1;
      return 0;
    });
  }, [activeFilter]);

  return (
    <div ref={pageRef} className="home-page">
      {/* Hero Section with WebGL GLSL Animated Gradient & God Rays */}
      <section className="hero-section">
        <WebGLShaderCanvas variant="hero" className="hero-webgl-canvas" />
        <div className="hero-grid-overlay" aria-hidden="true" />

        <div className="container hero-content">
          <Motion.div
            initial={reducedMotion ? false : { opacity: 0, y: 12 }}
            animate={reducedMotion || ready ? { opacity: 1, y: 0 } : { opacity: 0, y: 12 }}
            transition={{ duration: reducedMotion ? 0 : 0.45 }}
            className="hero-badge mono"
          >
            <span className="hero-badge-dot" />
            WEBSITE INTELLIGENCE &amp; DIAGNOSTICS
          </Motion.div>

          <SplitFlipHeading as="h1" className="hero-title" ready={ready} delay={0.04} stagger={0.018}>
            Audit any website for
          </SplitFlipHeading>
          <div className="hero-title-flip-line">
            <span className="hero-title-static">complete </span>
            <SplitWordFlipper
              words={['Clarity.', 'Speed.', 'Security.', 'SEO Reach.']}
              ready={ready}
              className="hero-title-accent"
            />
          </div>

          <Motion.p
            initial={reducedMotion ? false : { opacity: 0, y: 16 }}
            animate={reducedMotion || ready ? { opacity: 1, y: 0 } : { opacity: 0, y: 16 }}
            transition={{ duration: reducedMotion ? 0 : 0.5, delay: reducedMotion ? 0 : 0.18 }}
            className="hero-subtitle"
          >
            Enter any publicly accessible URL to run a live, multi-page technical audit. Get transparent
            category scores, verified diagnostics, and prioritized remediation steps.
          </Motion.p>

          {/* Concentric Pill Scanner Input + Dual CTAs */}
          <Motion.form
            initial={reducedMotion ? false : { opacity: 0, y: 20 }}
            animate={reducedMotion || ready ? { opacity: 1, y: 0 } : { opacity: 0, y: 20 }}
            transition={{ duration: reducedMotion ? 0 : 0.55, delay: reducedMotion ? 0 : 0.24 }}
            className="scanner-form"
            onSubmit={handleSubmit}
            noValidate
          >
            <div className={`scanner-input-group ${error ? 'has-error' : ''}`}>
              <Globe className="scanner-input-icon" size={19} aria-hidden="true" />
              <input
                type="url"
                className="scanner-input"
                placeholder="https://example.com"
                aria-label="Website URL to analyze"
                value={urlInput}
                onChange={(e) => {
                  setUrlInput(e.target.value);
                  if (error) setError('');
                }}
                disabled={isSubmitting}
                autoComplete="url"
              />
              <Motion.button
                type="submit"
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                className="btn btn-primary scanner-submit-btn"
                disabled={isSubmitting}
              >
                {isSubmitting ? (
                  <>
                    <Loader2 size={16} className="animate-spin" />
                    Scanning...
                  </>
                ) : (
                  <>
                    Analyze Site
                    <ArrowRight size={16} />
                  </>
                )}
              </Motion.button>
            </div>

            {error && (
              <div className="scanner-error" role="alert">
                <AlertCircle size={15} />
                <span>{error}</span>
              </div>
            )}

            <div className="hero-dual-actions">
              <Motion.button
                type="button"
                whileHover={{ scale: 1.03 }}
                whileTap={{ scale: 0.97 }}
                className="hero-cta-dark"
                onClick={() => {
                  setUrlInput('https://example.com');
                  setError('');
                }}
              >
                Try example.com
              </Motion.button>
              <Motion.button
                type="button"
                whileHover={{ scale: 1.03 }}
                whileTap={{ scale: 0.97 }}
                className="hero-cta-light"
                onClick={() => navigate('/about')}
              >
                Learn more
                <ArrowUpRight size={15} />
              </Motion.button>
            </div>

            <div className="scanner-meta-row">
              <span>Max 10 internal pages per scan</span>
              <span className="meta-sep" aria-hidden="true">&bull;</span>
              <span>SSRF-safe read-only inspection</span>
              <span className="meta-sep" aria-hidden="true">&bull;</span>
              <span>No login required</span>
            </div>
          </Motion.form>

          {/* Layered Dashboard Preview Inspired by Attached Reference */}
          <HeroDashboardPreview ready={ready} />
        </div>
      </section>

      {/* Feature Cards with GSAP Flip Filter & ScrollTrigger Reveal */}
      <section className="section-block">
        <div className="container">
          <div className="section-header-row scroll-reveal-block">
            <div className="section-header">
              <span className="section-eyebrow mono">FOUR DIAGNOSTIC PILLARS</span>
              <SplitFlipHeading as="h2" className="section-title" scrollTrigger stagger={0.016}>
                Precision telemetry across every layer.
              </SplitFlipHeading>
              <p className="section-desc">
                Every score is derived strictly from observable HTTP responses, HTML structure, and
                browser telemetry—never hardcoded or estimated.
              </p>
            </div>

            <div className="pillar-filter-group" role="tablist" aria-label="Focus audit pillar">
              {PILLAR_FILTERS.map((filter) => (
                <button
                  key={filter}
                  type="button"
                  role="tab"
                  aria-selected={activeFilter === filter}
                  className={`pillar-filter-btn ${activeFilter === filter ? 'is-active' : ''}`}
                  onClick={() => handleFilterChange(filter)}
                >
                  {filter}
                </button>
              ))}
            </div>
          </div>

          <div ref={featuresGridRef} className="features-grid">
            {orderedFeatures.map((feat) => {
              const Icon = feat.icon;
              const isHighlighted = activeFilter !== 'All' && feat.group === activeFilter;
              const isDimmed = activeFilter !== 'All' && feat.group !== activeFilter;
              return (
                <article
                  key={feat.id}
                  data-flip-id={feat.id}
                  className={`surface-card-interactive feature-card ${
                    isHighlighted ? 'is-highlighted' : ''
                  } ${isDimmed ? 'is-dimmed' : ''}`}
                >
                  <div className="feature-card-top">
                    <div className="feature-icon-box">
                      <Icon size={20} />
                    </div>
                    <span className="feature-weight mono">{feat.weight}</span>
                  </div>
                  <h3 className="feature-title">{feat.title}</h3>
                  <p className="feature-desc">{feat.description}</p>
                  <div className="feature-tags">
                    {feat.checks.map((check) => (
                      <span key={check} className="feature-tag">
                        {check}
                      </span>
                    ))}
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* How Clarify Works */}
      <section className="section-block workflow-section">
        <div className="container">
          <div className="section-header scroll-reveal-block">
            <span className="section-eyebrow mono">DETERMINISTIC PIPELINE</span>
            <SplitFlipHeading as="h2" className="section-title" scrollTrigger stagger={0.016}>
              How clarify works under the hood.
            </SplitFlipHeading>
            <p className="section-desc">
              A transparent, security-first scanning pipeline paired with automated developer
              recommendations and instant PDF reporting.
            </p>
          </div>

          <div className="workflow-grid">
            {WORKFLOW_STEPS.map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.step} className="surface-card workflow-card workflow-card-reveal">
                  <div className="workflow-card-head">
                    <span className="workflow-step mono">{item.step}</span>
                    <div className="workflow-icon">
                      <Icon size={18} />
                    </div>
                  </div>
                  <h3 className="workflow-title">{item.title}</h3>
                  <p className="workflow-desc">{item.description}</p>
                </div>
              );
            })}
          </div>

          <div className="surface-card export-banner scroll-reveal-block">
            <div className="export-banner-left">
              <div className="export-icon-wrap">
                <FileText size={20} />
              </div>
              <div>
                <h3 className="export-banner-title">Export-Ready Technical Reports</h3>
                <p className="export-banner-desc">
                  Every completed audit includes an interactive dashboard, priority-sorted findings,
                  and one-click PDF export ready to share with your team.
                </p>
              </div>
            </div>
            <Motion.button
              type="button"
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.97 }}
              className="btn btn-primary"
              onClick={() => navigate('/about')}
            >
              View Scoring Methodology
              <ArrowUpRight size={15} />
            </Motion.button>
          </div>
        </div>
      </section>
    </div>
  );
}
