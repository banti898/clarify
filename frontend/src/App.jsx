import { useCallback, useEffect, useState } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { MotionConfig } from 'motion/react';
import Lenis from 'lenis';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ThemeProvider } from './components/ThemeProvider';
import { usePrefersReducedMotion } from './hooks/usePrefersReducedMotion';
import Preloader from './components/Preloader';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import HomePage from './pages/HomePage';
import AuditLoadingPage from './pages/AuditLoadingPage';
import DashboardPage from './pages/DashboardPage';
import DetailedReportPage from './pages/DetailedReportPage';
import PricingPage from './pages/PricingPage';
import AboutPage from './pages/AboutPage';

gsap.registerPlugin(ScrollTrigger);

function ScrollManager() {
  const { pathname } = useLocation();

  useEffect(() => {
    if (window.__clarifyLenis) {
      window.__clarifyLenis.scrollTo(0, { immediate: true });
    } else {
      window.scrollTo(0, 0);
    }
    const id = requestAnimationFrame(() => ScrollTrigger.refresh());
    return () => cancelAnimationFrame(id);
  }, [pathname]);

  return null;
}

export default function App() {
  const reducedMotion = usePrefersReducedMotion();
  const [showPreloader, setShowPreloader] = useState(() => !reducedMotion);
  const [introReady, setIntroReady] = useState(() => reducedMotion);

  useEffect(() => {
    if (reducedMotion) {
      setShowPreloader(false);
      setIntroReady(true);
    }
  }, [reducedMotion]);

  const handleCurtainOpen = useCallback(() => {
    setIntroReady(true);
    requestAnimationFrame(() => ScrollTrigger.refresh());
  }, []);

  const handlePreloaderComplete = useCallback(() => {
    setShowPreloader(false);
    requestAnimationFrame(() => ScrollTrigger.refresh());
  }, []);

  useEffect(() => {
    if (reducedMotion) {
      delete window.__clarifyLenis;
      return undefined;
    }

    const lenis = new Lenis({
      duration: 1.05,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: true,
    });

    lenis.on('scroll', ScrollTrigger.update);

    const tick = (time) => {
      lenis.raf(time * 1000);
    };

    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);

    window.__clarifyLenis = lenis;

    return () => {
      gsap.ticker.remove(tick);
      lenis.destroy();
      delete window.__clarifyLenis;
    };
  }, [reducedMotion]);

  return (
    <ThemeProvider>
      <MotionConfig reducedMotion="user">
        <BrowserRouter>
          {showPreloader && !reducedMotion && (
            <Preloader
              onCurtainOpen={handleCurtainOpen}
              onComplete={handlePreloaderComplete}
            />
          )}
          <ScrollManager />
          <div className="app-shell">
            <Navbar />
            <main className="app-main">
              <Routes>
                <Route path="/" element={<HomePage ready={introReady} />} />
                <Route path="/audit/:scanId" element={<AuditLoadingPage />} />
                <Route path="/dashboard" element={<DashboardPage />} />
                <Route path="/dashboard/:scanId" element={<DashboardPage />} />
                <Route path="/report" element={<DetailedReportPage />} />
                <Route path="/report/:scanId" element={<DetailedReportPage />} />
                <Route path="/pricing" element={<PricingPage />} />
                <Route path="/about" element={<AboutPage />} />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </main>
            <Footer />
          </div>
        </BrowserRouter>
      </MotionConfig>
    </ThemeProvider>
  );
}
