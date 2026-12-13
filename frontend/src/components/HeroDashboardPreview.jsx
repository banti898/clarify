import { useEffect, useRef } from 'react';
import { motion as Motion } from 'motion/react';
import { animate, stagger } from 'animejs';
import {
  LayoutDashboard,
  ShieldCheck,
  Search,
  Gauge,
  FileText,
  ArrowUpRight,
  Share2,
  CheckCircle2,
  Globe,
} from 'lucide-react';
import ClarifyLogo from './ClarifyLogo';
import { useTheme } from 'next-themes';
import { usePrefersReducedMotion } from '../hooks/usePrefersReducedMotion';
import './HeroDashboardPreview.css';

const BAR_METRICS = [
  { label: 'SEO', height: 84, accent: false },
  { label: 'Perf', height: 66, accent: false },
  { label: 'Sec', height: 92, accent: true },
  { label: 'A11y', height: 74, accent: false },
  { label: 'HTML', height: 88, accent: true },
  { label: 'CWV', height: 70, accent: false },
];

export default function HeroDashboardPreview({ ready = true }) {
  const containerRef = useRef(null);
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme === 'dark';
  const reducedMotion = usePrefersReducedMotion();

  useEffect(() => {
    const el = containerRef.current;
    if (!el || !ready || reducedMotion) return undefined;

    const bars = el.querySelectorAll('.preview-mini-bar-fill');
    const anim = animate(bars, {
      scaleY: [0, 1],
      opacity: [0.3, 1],
      delay: stagger(65, { start: 260 }),
      duration: 640,
      ease: 'outExpo',
    });

    return () => {
      anim?.revert?.();
    };
  }, [ready, reducedMotion]);

  const frameInitial = reducedMotion ? false : { opacity: 0, y: 32, scale: 0.97 };
  const frameAnimate = reducedMotion
    ? { opacity: 1, y: 0, scale: 1 }
    : ready
    ? { opacity: 1, y: 0, scale: 1 }
    : { opacity: 0, y: 32, scale: 0.97 };

  return (
    <div ref={containerRef} className="hero-showcase-wrap">
      {/* Main Centered Browser/Dashboard Frame */}
      <Motion.div
        className="showcase-device-frame"
        initial={frameInitial}
        animate={frameAnimate}
        transition={{ duration: reducedMotion ? 0 : 0.68, ease: [0.22, 1, 0.36, 1], delay: reducedMotion ? 0 : 0.1 }}
      >
        <div className="showcase-screen">
          {/* Sidebar */}
          <aside className="showcase-sidebar" aria-hidden="true">
            <div className="showcase-sidebar-logo">
              <ClarifyLogo size={24} theme={isDark ? 'dark' : 'light'} />
            </div>
            <div className="showcase-sidebar-nav">
              <div className="showcase-nav-item is-active">
                <LayoutDashboard size={14} />
                <span>Dashboard</span>
              </div>
              <div className="showcase-nav-item">
                <Search size={14} />
                <span>SEO Checks</span>
              </div>
              <div className="showcase-nav-item">
                <ShieldCheck size={14} />
                <span>Security</span>
              </div>
              <div className="showcase-nav-item">
                <FileText size={14} />
                <span>PDF Report</span>
              </div>
            </div>
          </aside>

          {/* Main Dashboard Content */}
          <div className="showcase-body">
            <div className="showcase-topbar">
              <div>
                <div className="showcase-welcome">Live Site Overview</div>
                <div className="showcase-domain mono">clarify-audit.dev • 10 pages crawled</div>
              </div>
              <div className="showcase-user-pill">
                <span className="showcase-avatar">C</span>
                <div className="showcase-user-meta">
                  <strong>Audit Engine</strong>
                  <span>Active</span>
                </div>
              </div>
            </div>

            {/* 3 KPI Sparkline Cards */}
            <div className="showcase-kpis">
              <div className="showcase-kpi-card">
                <div className="kpi-head">
                  <span>Health Score</span>
                  <span className="kpi-delta is-up">+6.4%</span>
                </div>
                <div className="kpi-num">94.2</div>
                <svg viewBox="0 0 120 26" className="kpi-spark" fill="none">
                  <path
                    d="M2 22 C 24 20, 32 10, 52 14 C 72 18, 92 4, 118 6"
                    stroke="#00c82b"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                  />
                </svg>
              </div>

              <div className="showcase-kpi-card">
                <div className="kpi-head">
                  <span>Avg Latency</span>
                  <span className="kpi-delta is-teal">-18ms</span>
                </div>
                <div className="kpi-num">142ms</div>
                <svg viewBox="0 0 120 26" className="kpi-spark" fill="none">
                  <path
                    d="M2 8 C 28 11, 46 21, 68 15 C 88 9, 102 18, 118 11"
                    stroke="#6b9080"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                  />
                </svg>
              </div>

              <div className="showcase-kpi-card">
                <div className="kpi-head">
                  <span>Checks Passed</span>
                  <span className="kpi-delta is-up">95%</span>
                </div>
                <div className="kpi-num">38 / 40</div>
                <svg viewBox="0 0 120 26" className="kpi-spark" fill="none">
                  <path
                    d="M2 18 C 30 16, 48 14, 72 10 C 92 7, 104 9, 118 4"
                    stroke="#a4c3b2"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                  />
                </svg>
              </div>
            </div>

            {/* Lower Timeline Bar Preview */}
            <div className="showcase-chart-panel">
              <div className="showcase-chart-head">
                <span>Audit telemetry across internal routes</span>
                <span className="mono showcase-badge-mini">10 / 10 Routes</span>
              </div>
              <div className="showcase-bar-row">
                {[64, 78, 86, 72, 94, 88, 96, 82].map((val, i) => (
                  <div key={i} className="showcase-bar-col">
                    <div className="showcase-bar-pill" style={{ height: `${val}%` }} />
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </Motion.div>

      {/* Floating Left Pill 1 */}
      <Motion.div
        className="float-card float-left-top"
        initial={reducedMotion ? false : { opacity: 0, x: -24, y: 12, rotate: -4 }}
        animate={reducedMotion || ready ? { opacity: 1, x: 0, y: 0, rotate: -3 } : { opacity: 0, x: -24, y: 12, rotate: -4 }}
        transition={{ duration: reducedMotion ? 0 : 0.58, delay: reducedMotion ? 0 : 0.25, ease: [0.22, 1, 0.36, 1] }}
        whileHover={reducedMotion ? undefined : { y: -4, rotate: -1, transition: { duration: 0.2 } }}
      >
        <span className="float-vibrant-dot">
          <ArrowUpRight size={14} />
        </span>
        <span className="float-pill-text mono">+98 SEO Score</span>
      </Motion.div>

      {/* Floating Left Card 2 */}
      <Motion.div
        className="float-card float-left-mid"
        initial={reducedMotion ? false : { opacity: 0, x: -30, y: 16, rotate: 2 }}
        animate={reducedMotion || ready ? { opacity: 1, x: 0, y: 0, rotate: 1.5 } : { opacity: 0, x: -30, y: 16, rotate: 2 }}
        transition={{ duration: reducedMotion ? 0 : 0.58, delay: reducedMotion ? 0 : 0.34, ease: [0.22, 1, 0.36, 1] }}
        whileHover={reducedMotion ? undefined : { y: -4, rotate: 0, transition: { duration: 0.2 } }}
      >
        <span className="float-teal-icon">
          <ShieldCheck size={16} />
        </span>
        <div>
          <div className="float-card-title">HSTS &amp; TLS 1.3</div>
          <div className="float-card-sub">SSL Certificate Verified</div>
        </div>
      </Motion.div>

      {/* Floating Left Bottom Card */}
      <Motion.div
        className="float-card float-left-bottom"
        initial={reducedMotion ? false : { opacity: 0, x: -28, y: 24, rotate: -3 }}
        animate={reducedMotion || ready ? { opacity: 1, x: 0, y: 0, rotate: -2.2 } : { opacity: 0, x: -28, y: 24, rotate: -3 }}
        transition={{ duration: reducedMotion ? 0 : 0.62, delay: reducedMotion ? 0 : 0.42, ease: [0.22, 1, 0.36, 1] }}
        whileHover={reducedMotion ? undefined : { y: -5, rotate: 0, transition: { duration: 0.2 } }}
      >
        <div className="float-audit-row">
          <div className="float-globe-badge">
            <Globe size={17} />
          </div>
          <div>
            <div className="float-card-title">Multi-Page Crawler</div>
            <div className="float-card-sub">SSRF-Protected Inspection</div>
          </div>
        </div>
        <div className="float-audit-footer">
          <span className="float-status-pill">
            <CheckCircle2 size={13} />
            Ready
          </span>
          <span className="mono float-tag-text">LIVE</span>
        </div>
      </Motion.div>

      {/* Floating Right Top Card: 6-bar Category Telemetry */}
      <Motion.div
        className="float-card float-right-top"
        initial={reducedMotion ? false : { opacity: 0, x: 28, y: 14, rotate: 3 }}
        animate={reducedMotion || ready ? { opacity: 1, x: 0, y: 0, rotate: 2.2 } : { opacity: 0, x: 28, y: 14, rotate: 3 }}
        transition={{ duration: reducedMotion ? 0 : 0.62, delay: reducedMotion ? 0 : 0.32, ease: [0.22, 1, 0.36, 1] }}
        whileHover={reducedMotion ? undefined : { y: -5, rotate: 0, transition: { duration: 0.2 } }}
      >
        <div className="float-chart-header">
          <span className="float-card-title">Pillar Scores</span>
          <Gauge size={14} className="float-chart-icon" />
        </div>
        <div className="float-mini-bars">
          {BAR_METRICS.map((bar) => (
            <div key={bar.label} className="preview-mini-bar-col">
              <div className="preview-mini-bar-track">
                <div
                  className={`preview-mini-bar-fill ${bar.accent ? 'is-accent' : ''}`}
                  style={{ height: `${bar.height}%` }}
                />
              </div>
              <span className="preview-mini-bar-label">{bar.label}</span>
            </div>
          ))}
        </div>
      </Motion.div>

      {/* Floating Right Bottom Card */}
      <Motion.div
        className="float-card float-right-bottom"
        initial={reducedMotion ? false : { opacity: 0, x: 24, y: 20, rotate: -2 }}
        animate={reducedMotion || ready ? { opacity: 1, x: 0, y: 0, rotate: -1.5 } : { opacity: 0, x: 24, y: 20, rotate: -2 }}
        transition={{ duration: reducedMotion ? 0 : 0.62, delay: reducedMotion ? 0 : 0.45, ease: [0.22, 1, 0.36, 1] }}
        whileHover={reducedMotion ? undefined : { y: -4, rotate: 0, transition: { duration: 0.2 } }}
      >
        <div className="float-share-avatars">
          <span className="share-chip" style={{ background: '#151d19', color: '#2dff5a' }}>S</span>
          <span className="share-chip" style={{ background: '#385646', color: '#f6fff8' }}>P</span>
          <span className="share-chip" style={{ background: '#6b9080', color: '#f6fff8' }}>A</span>
        </div>
        <div className="float-share-row">
          <span>Export PDF Report</span>
          <span className="float-share-btn">
            <Share2 size={13} />
          </span>
        </div>
      </Motion.div>
    </div>
  );
}
