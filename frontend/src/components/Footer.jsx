import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { motion as Motion } from 'motion/react';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ArrowUpRight, ShieldCheck, Gauge, Search, Eye, Heart } from 'lucide-react';
import WebGLShaderCanvas from './WebGLShaderCanvas';
import ClarifyLogo from './ClarifyLogo';
import { SplitFlipHeading } from './SplitFlipText';
import { usePrefersReducedMotion } from '../hooks/usePrefersReducedMotion';
import './Footer.css';

gsap.registerPlugin(ScrollTrigger);

export default function Footer() {
  const footerRef = useRef(null);
  const reducedMotion = usePrefersReducedMotion();

  useEffect(() => {
    const el = footerRef.current;
    if (!el || reducedMotion) return undefined;

    const ctx = gsap.context(() => {
      gsap.from('.footer-reveal', {
        opacity: 0,
        y: 24,
        duration: 0.65,
        stagger: 0.08,
        ease: 'power3.out',
        force3D: true,
        clearProps: 'transform,opacity',
        scrollTrigger: {
          trigger: el,
          start: 'top 94%',
          fastScrollEnd: true,
          once: true,
        },
      });
    }, footerRef);

    return () => ctx.revert();
  }, [reducedMotion]);

  return (
    <footer ref={footerRef} className="site-footer">
      {/* Full-Width WebGL GLSL Animated Gradient & Volumetric God Rays */}
      <WebGLShaderCanvas variant="footer" className="footer-webgl-bg" />
      <div className="footer-shader-scrim" aria-hidden="true" />

      <div className="container footer-inner">
        {/* Top CTA Banner inside Bold Full-Width Footer */}
        <div className="footer-hero-band footer-reveal">
          <div className="footer-hero-copy">
            <SplitFlipHeading as="h2" className="footer-headline" scrollTrigger stagger={0.018}>
              Make every page faster, safer, and crystal clear.
            </SplitFlipHeading>
          </div>

          <div className="footer-cta-card">
            <p className="footer-cta-desc">
              Launch a live SSRF-safe technical scan across up to 10 internal routes in seconds.
            </p>
            <div className="footer-cta-actions">
              <Motion.div whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }}>
                <Link to="/" className="footer-btn-vibrant">
                  Start New Audit
                  <ArrowUpRight size={16} />
                </Link>
              </Motion.div>
              <Motion.div whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }}>
                <Link to="/about" className="footer-btn-outline">
                  Scoring Docs
                </Link>
              </Motion.div>
            </div>
          </div>
        </div>

        {/* Navigation & Pillar Columns */}
        <div className="footer-columns">
          <div className="footer-brand-col footer-reveal">
            <ClarifyLogo size={38} theme="dark" />
            <p className="footer-brand-desc">
              clarify turns raw HTTP responses, DOM semantics, security headers, and performance
              telemetry into transparent, developer-ready audit reports.
            </p>
            <div className="footer-pillar-chips">
              <span className="footer-chip">
                <Search size={13} /> SEO
              </span>
              <span className="footer-chip">
                <Gauge size={13} /> Performance
              </span>
              <span className="footer-chip">
                <ShieldCheck size={13} /> Security
              </span>
              <span className="footer-chip">
                <Eye size={13} /> Accessibility
              </span>
            </div>
          </div>

          <div className="footer-nav-col footer-reveal">
            <h4 className="footer-col-title">Platform</h4>
            <ul className="footer-col-list">
              <li><Link to="/">Website Scanner</Link></li>
              <li><Link to="/dashboard">Intelligence Dashboard</Link></li>
              <li><Link to="/report">Detailed Report</Link></li>
              <li><Link to="/pricing">Pricing &amp; Plans</Link></li>
              <li><Link to="/about">Architecture &amp; About</Link></li>
            </ul>
          </div>

          <div className="footer-nav-col footer-reveal">
            <h4 className="footer-col-title">Audit Weights</h4>
            <ul className="footer-col-list">
              <li><span>SEO Structure</span><span className="mono footer-pct">30%</span></li>
              <li><span>Performance Metrics</span><span className="mono footer-pct">25%</span></li>
              <li><span>Accessibility Checks</span><span className="mono footer-pct">25%</span></li>
              <li><span>Security Config</span><span className="mono footer-pct">20%</span></li>
            </ul>
          </div>
        </div>

        {/* Bottom Wordmark & Legal Row */}
        <div className="footer-bottom footer-reveal">
          <p className="footer-copy">
            &copy; {new Date().getFullYear()} clarify — Website Intelligence &amp; Technical Auditing Platform.
          </p>
          <p className="footer-credit">
            <span>Developed &amp; Designed by</span>
            <Heart size={14} className="footer-heart-icon" aria-hidden="true" />
            <strong>Banti</strong>
          </p>
        </div>
      </div>
    </footer>
  );
}
