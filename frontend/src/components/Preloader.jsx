import { useEffect, useRef } from 'react';
import { animate } from 'animejs';
import { gsap } from 'gsap';
import ClarifyLogo from './ClarifyLogo';
import './Preloader.css';

export default function Preloader({ onCurtainOpen, onComplete }) {
  const rootRef = useRef(null);
  const topCurtainRef = useRef(null);
  const bottomCurtainRef = useRef(null);
  const hudRef = useRef(null);
  const progressFillRef = useRef(null);
  const progressTrackRef = useRef(null);
  const counterRef = useRef(null);
  const statusRef = useRef(null);
  const seamLineRef = useRef(null);

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced) {
      onCurtainOpen?.();
      onComplete?.();
      return;
    }

    const prevOverflow = document.documentElement.style.overflow;
    document.documentElement.style.overflow = 'hidden';
    window.__clarifyLenis?.stop?.();

    const state = { val: 0 };
    let tl = null;
    let isCancelled = false;

    const countAnim = animate(state, {
      val: 100,
      duration: 1350,
      ease: 'inOutCubic',
      onUpdate: () => {
        if (isCancelled) return;
        const pct = Math.min(100, Math.round(state.val));
        if (counterRef.current) {
          counterRef.current.textContent = String(pct).padStart(2, '0');
        }
        if (progressFillRef.current) {
          progressFillRef.current.style.transform = `scaleX(${state.val / 100})`;
        }
        if (statusRef.current) {
          if (pct >= 100) {
            statusRef.current.textContent = 'LOADING COMPLETED';
            statusRef.current.dataset.done = 'true';
          } else if (pct >= 60) {
            statusRef.current.textContent = 'CALIBRATING DIAGNOSTICS';
          } else if (pct >= 25) {
            statusRef.current.textContent = 'PREPARING WORKSPACE';
          }
        }
      },
      onComplete: () => {
        if (isCancelled) return;

        if (counterRef.current) counterRef.current.textContent = '100';
        if (progressFillRef.current) progressFillRef.current.style.transform = 'scaleX(1)';
        if (statusRef.current) {
          statusRef.current.textContent = 'LOADING COMPLETED';
          statusRef.current.dataset.done = 'true';
        }

        tl = gsap.timeline({
          onComplete: () => {
            document.documentElement.style.overflow = prevOverflow;
            window.__clarifyLenis?.start?.();
            onComplete?.();
          },
        });

        tl.to(
          [hudRef.current, progressTrackRef.current],
          {
            opacity: 0,
            scale: 0.96,
            duration: 0.24,
            ease: 'power2.in',
            force3D: true,
          },
          '+=0.14'
        )
          .to(
            seamLineRef.current,
            {
              scaleX: 1,
              opacity: 0.75,
              duration: 0.22,
              ease: 'power2.out',
              force3D: true,
            },
            '<'
          )
          .add(() => {
            document.documentElement.style.overflow = prevOverflow;
            window.__clarifyLenis?.start?.();
            onCurtainOpen?.();
          })
          .to(
            seamLineRef.current,
            {
              opacity: 0,
              duration: 0.18,
              ease: 'power1.out',
            },
            '<'
          )
          .to(
            topCurtainRef.current,
            {
              yPercent: -104,
              duration: 0.82,
              ease: 'power4.inOut',
              force3D: true,
            },
            '<'
          )
          .to(
            bottomCurtainRef.current,
            {
              yPercent: 104,
              duration: 0.82,
              ease: 'power4.inOut',
              force3D: true,
            },
            '<'
          );
      },
    });

    return () => {
      isCancelled = true;
      countAnim?.revert?.();
      tl?.kill();
      document.documentElement.style.overflow = prevOverflow;
      window.__clarifyLenis?.start?.();
    };
  }, [onCurtainOpen, onComplete]);

  return (
    <div ref={rootRef} className="preloader-root" aria-live="polite" aria-label="Loading clarify">
      {/* Top Edge-to-Edge Progress Bar */}
      <div ref={progressTrackRef} className="preloader-progress-track">
        <div ref={progressFillRef} className="preloader-progress-fill" />
      </div>

      {/* Top Curtain Half */}
      <div ref={topCurtainRef} className="preloader-curtain preloader-curtain-top">
        <div className="preloader-glow-top" />
      </div>

      {/* Bottom Curtain Half */}
      <div ref={bottomCurtainRef} className="preloader-curtain preloader-curtain-bottom">
        <div className="preloader-glow-bottom" />
      </div>

      {/* Center Horizontal Split Seam */}
      <div ref={seamLineRef} className="preloader-seam" />

      {/* Big 0 - 100 Counter HUD */}
      <div ref={hudRef} className="preloader-hud">
        <div className="preloader-brand-pill">
          <ClarifyLogo size={28} theme="dark" />
        </div>

        <div className="preloader-counter-row">
          <span ref={counterRef} className="preloader-counter">
            00
          </span>
          <span className="preloader-percent">%</span>
        </div>

        <div ref={statusRef} className="preloader-status mono">
          INITIALIZING ENGINE
        </div>
      </div>
    </div>
  );
}
