import { useEffect, useRef } from 'react';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { Shield, Cpu, Layers, FileCheck2, Lock } from 'lucide-react';
import { SplitFlipHeading } from '../components/SplitFlipText';
import { usePrefersReducedMotion } from '../hooks/usePrefersReducedMotion';
import './AboutPage.css';

gsap.registerPlugin(ScrollTrigger);

const CAPABILITIES = [
  { group: 'Crawl & Discovery', items: ['Public Domain Validation', 'SSRF & IP Safety Guards', 'Up to 10 Internal Pages', 'Sitemap & Robots Inspection'] },
  { group: 'Scoring Integrity', items: ['Weighted 4-Pillar Model', 'Zero Penalty for Untested', 'SSL & Header Verification', 'Semantic HTML Checks'] },
  { group: 'Report Outputs', items: ['Interactive Overview', 'Priority-Sorted Findings', 'Actionable Code Fixes', 'One-Click PDF Export'] },
];

const WEIGHTS = [
  { domain: 'SEO Analysis', weight: '30%', checks: 'Title, Meta Description, H1/Headings, ALT text, Broken Links, Canonical, Sitemap, Robots.txt' },
  { domain: 'Performance', weight: '25%', checks: 'HTTP Response Latency, HTML Payload Size, Compression, Asset Counts, Browser Loading Metrics' },
  { domain: 'Security Config', weight: '20%', checks: 'HTTPS, Redirects, SSL Certificate, HSTS, CSP, X-Content-Type-Options, Referrer-Policy, Frame Protection' },
  { domain: 'Accessibility', weight: '25%', checks: 'Image ALT, Form Labels, Button Names, HTML Lang, Heading Order, Document Title, Semantic HTML' },
];

export default function AboutPage() {
  const pageRef = useRef(null);
  const reducedMotion = usePrefersReducedMotion();

  useEffect(() => {
    const el = pageRef.current;
    if (!el || reducedMotion) return undefined;

    const ctx = gsap.context(() => {
      gsap.from('.about-reveal', {
        opacity: 0,
        y: 26,
        duration: 0.65,
        stagger: 0.1,
        ease: 'power3.out',
        force3D: true,
        clearProps: 'transform,opacity',
        scrollTrigger: {
          trigger: el,
          start: 'top 92%',
          once: true,
        },
      });
    }, pageRef);

    const refreshId = setTimeout(() => ScrollTrigger.refresh(), 200);
    return () => {
      clearTimeout(refreshId);
      ctx.revert();
    };
  }, [reducedMotion]);

  return (
    <div ref={pageRef} className="container about-page">
      <div className="about-hero">
        <span className="about-eyebrow mono">ARCHITECTURE &amp; METHODOLOGY</span>
        <SplitFlipHeading as="h1" className="about-title" stagger={0.02}>
          About clarify
        </SplitFlipHeading>
        <p className="about-lead">
          clarify is an automated, security-aware website auditing platform built to help
          developers and website owners diagnose real technical issues across SEO, Performance,
          Security Configuration, and Accessibility.
        </p>
      </div>

      <div className="about-highlights-grid">
        <div className="surface-card-interactive about-card about-reveal">
          <div className="about-icon-box">
            <Shield size={20} className="about-icon" />
          </div>
          <h3>SSRF-Protected Scanning</h3>
          <p>
            Strictly validates URLs and resolved DNS IPs—blocking localhost, private IPv4/IPv6
            ranges, link-local addresses, cloud metadata endpoints, and unsafe redirects.
          </p>
        </div>

        <div className="surface-card-interactive about-card about-reveal">
          <div className="about-icon-box">
            <FileCheck2 size={20} className="about-icon" />
          </div>
          <h3>Transparent Scoring</h3>
          <p>
            Every check reports Pass, Warning, Fail, Not Applicable, or Not Tested. Unmeasured
            checks are never treated as failures or penalized.
          </p>
        </div>

        <div className="surface-card-interactive about-card about-reveal">
          <div className="about-icon-box">
            <Cpu size={20} className="about-icon" />
          </div>
          <h3>Grounded Remediation</h3>
          <p>
            Produces structured, verifiable remediation steps directly from scanner findings—never
            inventing problems or scores—and works cleanly offline with deterministic rules.
          </p>
        </div>
      </div>

      {/* Scoring Weights */}
      <section className="surface-card about-section about-reveal">
        <div className="about-section-head">
          <div className="about-icon-box">
            <Layers size={18} className="about-icon" />
          </div>
          <h2>Weighted Scoring Architecture</h2>
        </div>
        <div className="weights-table-wrap">
          <table className="weights-table">
            <thead>
              <tr>
                <th>Audit Domain</th>
                <th>Weight</th>
                <th>Evaluated Signals</th>
              </tr>
            </thead>
            <tbody>
              {WEIGHTS.map((row) => (
                <tr key={row.domain}>
                  <td className="weight-domain">{row.domain}</td>
                  <td className="mono weight-pct">{row.weight}</td>
                  <td className="weight-checks">{row.checks}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Audit Scope & Capabilities */}
      <section className="surface-card about-section about-reveal">
        <div className="about-section-head">
          <div className="about-icon-box">
            <Lock size={18} className="about-icon" />
          </div>
          <h2>Inspection Scope &amp; Deliverables</h2>
        </div>
        <div className="stack-grid">
          {CAPABILITIES.map((col) => (
            <div key={col.group} className="stack-col">
              <h3>{col.group}</h3>
              <ul>
                {col.items.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
