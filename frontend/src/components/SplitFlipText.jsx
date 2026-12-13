import { createElement, useEffect, useRef, useState } from 'react';
import { gsap } from 'gsap';
import { SplitText } from 'gsap/SplitText';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { Flip } from 'gsap/Flip';
import { usePrefersReducedMotion } from '../hooks/usePrefersReducedMotion';

gsap.registerPlugin(SplitText, ScrollTrigger, Flip);

/**
 * Splits text using GSAP SplitText so every letter animates in a staggered
 * 3D flip/rise wave, either when `ready` becomes true or on scroll reveal.
 * Automatically disables DOM splitting and transforms when prefers-reduced-motion is active.
 */
export function SplitFlipHeading({
  as = 'h1',
  children,
  className = '',
  scrollTrigger = false,
  ready = true,
  delay = 0,
  stagger = 0.02,
  style,
}) {
  const elRef = useRef(null);
  const reducedMotion = usePrefersReducedMotion();

  useEffect(() => {
    const el = elRef.current;
    if (!el || reducedMotion || (!scrollTrigger && !ready)) return undefined;

    let split = null;
    const ctx = gsap.context(() => {
      split = new SplitText(el, {
        type: 'words,chars',
        wordsClass: 'split-word',
        charsClass: 'split-char-wrapper',
      });

      gsap.set(split.chars, {
        display: 'inline-block',
        transformOrigin: '50% 50% -16px',
        willChange: 'transform, opacity',
      });

      const animVars = {
        opacity: 0,
        y: 22,
        rotateX: -68,
        scale: 0.94,
        duration: 0.62,
        stagger: { each: stagger, from: 'start' },
        ease: 'back.out(1.35)',
        delay,
        force3D: true,
        clearProps: 'transform,opacity,willChange',
      };

      if (scrollTrigger) {
        gsap.from(split.chars, {
          ...animVars,
          scrollTrigger: {
            trigger: el,
            start: 'top 92%',
            fastScrollEnd: true,
            once: true,
          },
        });
      } else {
        gsap.from(split.chars, animVars);
      }
    }, elRef);

    return () => {
      ctx.revert();
      split?.revert();
    };
  }, [scrollTrigger, ready, delay, stagger, reducedMotion]);

  const hiddenUntilReady = !reducedMotion && !scrollTrigger && !ready;

  return createElement(
    as,
    {
      ref: elRef,
      className: `split-perspective ${className}`,
      style: hiddenUntilReady ? { ...style, opacity: 0 } : style,
    },
    children
  );
}

/**
 * Interactive word-flip cycler powered by GSAP SplitText + 3D character stagger.
 * Switches cleanly without character transforms when prefers-reduced-motion is active.
 */
export function SplitWordFlipper({
  words = ['Clarity.', 'Speed.', 'Security.', 'SEO Reach.'],
  intervalMs = 2600,
  ready = true,
  className = '',
}) {
  const [index, setIndex] = useState(0);
  const wordRef = useRef(null);
  const reducedMotion = usePrefersReducedMotion();

  useEffect(() => {
    if (!ready) return undefined;
    const timer = setInterval(() => {
      setIndex((prev) => (prev + 1) % words.length);
    }, intervalMs);
    return () => clearInterval(timer);
  }, [words.length, intervalMs, ready]);

  useEffect(() => {
    const el = wordRef.current;
    if (!el || !ready || reducedMotion) return undefined;

    let split = null;
    const ctx = gsap.context(() => {
      split = new SplitText(el, {
        type: 'words,chars',
        wordsClass: 'split-word',
        charsClass: 'split-char-wrapper',
      });

      gsap.set(split.chars, {
        display: 'inline-block',
        transformOrigin: '50% 50% -14px',
        willChange: 'transform, opacity',
      });

      gsap.from(split.chars, {
        opacity: 0,
        y: 18,
        rotateX: 74,
        duration: 0.48,
        stagger: 0.028,
        ease: 'power3.out',
        force3D: true,
        clearProps: 'transform,opacity,willChange',
      });
    }, wordRef);

    return () => {
      ctx.revert();
      split?.revert();
    };
  }, [index, ready, reducedMotion]);

  return (
    <span
      className={`inline-block split-perspective ${className}`}
      style={{
        verticalAlign: 'baseline',
        whiteSpace: 'nowrap',
        opacity: reducedMotion || ready ? 1 : 0,
      }}
    >
      <span ref={wordRef} key={words[index]} className="inline-block" style={{ whiteSpace: 'nowrap' }}>
        {words[index]}
      </span>
    </span>
  );
}
