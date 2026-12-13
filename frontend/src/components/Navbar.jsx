import { useCallback, useEffect, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { motion as Motion, AnimatePresence } from 'motion/react';
import { Menu, X, ArrowUpRight, Sun, Moon } from 'lucide-react';
import ClarifyLogo from './ClarifyLogo';
import { useTheme } from 'next-themes';
import { useScrollLock } from '../hooks/useScrollLock';
import { usePrefersReducedMotion } from '../hooks/usePrefersReducedMotion';
import { LAST_SCAN_STORAGE_KEY } from '../services/auditApi';
import './Navbar.css';

export default function Navbar() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { resolvedTheme, setTheme } = useTheme();
  const isDark = resolvedTheme === 'dark';
  const toggleTheme = useCallback(() => {
    setTheme(isDark ? 'light' : 'dark');
  }, [isDark, setTheme]);
  const reducedMotion = usePrefersReducedMotion();

  const lastScanId = localStorage.getItem(LAST_SCAN_STORAGE_KEY);
  const dashboardPath = lastScanId ? `/dashboard/${lastScanId}` : '/dashboard';
  const reportPath = lastScanId ? `/report/${lastScanId}` : '/report';

  const closeMenu = useCallback(() => setMobileOpen(false), []);

  // Freeze page scroll underneath when mobile menu sheet is open
  useScrollLock(mobileOpen);

  // Close drawer on route change
  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  // Close drawer on Escape key or desktop resize
  useEffect(() => {
    if (!mobileOpen) return undefined;

    const onKeyDown = (e) => {
      if (e.key === 'Escape') setMobileOpen(false);
    };
    const mql = window.matchMedia('(min-width: 901px)');
    const onResize = (e) => {
      if (e.matches) setMobileOpen(false);
    };

    window.addEventListener('keydown', onKeyDown);
    mql.addEventListener?.('change', onResize);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      mql.removeEventListener?.('change', onResize);
    };
  }, [mobileOpen]);

  const navItems = [
    { to: '/', label: 'Scanner', end: true },
    { to: dashboardPath, label: 'Dashboard' },
    { to: reportPath, label: 'Detailed Report' },
    { to: '/pricing', label: 'Pricing' },
    { to: '/about', label: 'About' },
  ];

  return (
    <header className="navbar-wrapper">
      <div className="container">
        <div className="navbar-pill">
          <Link to="/" className="navbar-brand" onClick={closeMenu} aria-label="clarify home">
            <ClarifyLogo size={32} theme="dark" />
          </Link>

          <nav className="navbar-links" aria-label="Main navigation">
            {navItems.map((item) => (
              <NavLink
                key={item.label}
                to={item.to}
                end={item.end}
                className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
              >
                {({ isActive }) => (
                  <>
                    <span className="nav-link-label">{item.label}</span>
                    {isActive && (
                      <Motion.span
                        layoutId={reducedMotion ? undefined : 'navbar-active-pill'}
                        className="nav-active-bg"
                        transition={
                          reducedMotion
                            ? { duration: 0 }
                            : { type: 'spring', stiffness: 420, damping: 32 }
                        }
                      />
                    )}
                  </>
                )}
              </NavLink>
            ))}
          </nav>

          <div className="navbar-actions">
            {/* Dark Mode Switch inside Navbar Pill (Desktop & Mobile) */}
            <button
              type="button"
              className={`theme-toggle-switch ${isDark ? 'is-dark' : ''}`}
              onClick={toggleTheme}
              aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
              aria-pressed={isDark}
              title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
            >
              <span className="theme-toggle-thumb" aria-hidden="true">
                {isDark ? <Moon size={13} /> : <Sun size={13} />}
              </span>
              <span className="theme-toggle-icons" aria-hidden="true">
                <Sun size={12} />
                <Moon size={12} />
              </span>
            </button>

            <Link to="/about" className="nav-outline-btn" onClick={closeMenu}>
              Methodology
            </Link>

            <Motion.button
              type="button"
              whileHover={reducedMotion ? undefined : { scale: 1.03 }}
              whileTap={reducedMotion ? undefined : { scale: 0.97 }}
              className="nav-vibrant-btn"
              onClick={() => {
                closeMenu();
                navigate('/');
              }}
            >
              New Audit
              <ArrowUpRight size={15} />
            </Motion.button>

            <button
              type="button"
              className="mobile-menu-btn"
              aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileOpen}
              onClick={() => setMobileOpen((prev) => !prev)}
            >
              {mobileOpen ? <X size={18} /> : <Menu size={18} />}
            </button>
          </div>
        </div>

        <AnimatePresence>
          {mobileOpen && (
            <>
              <Motion.div
                className="mobile-drawer-backdrop"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: reducedMotion ? 0 : 0.18 }}
                onClick={closeMenu}
                aria-hidden="true"
              />
              <Motion.div
                className="mobile-drawer"
                data-lenis-prevent
                initial={reducedMotion ? { opacity: 1 } : { opacity: 0, y: -10, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: -8, scale: 0.98 }}
                transition={{ duration: reducedMotion ? 0 : 0.2, ease: 'easeOut' }}
              >
                {navItems.map((item) => (
                  <NavLink
                    key={item.label}
                    to={item.to}
                    end={item.end}
                    className={({ isActive }) => `mobile-nav-link ${isActive ? 'active' : ''}`}
                    onClick={closeMenu}
                  >
                    {item.label}
                  </NavLink>
                ))}

                <div className="mobile-theme-row">
                  <span>Appearance</span>
                  <button
                    type="button"
                    className="mobile-theme-pill"
                    onClick={toggleTheme}
                    aria-pressed={isDark}
                  >
                    {isDark ? <Moon size={14} /> : <Sun size={14} />}
                    <span>{isDark ? 'Dark Mode' : 'Light Mode'}</span>
                  </button>
                </div>

                <button
                  type="button"
                  className="mobile-cta-btn"
                  onClick={() => {
                    closeMenu();
                    navigate('/');
                  }}
                >
                  New Audit
                  <ArrowUpRight size={15} />
                </button>
              </Motion.div>
            </>
          )}
        </AnimatePresence>
      </div>
    </header>
  );
}
