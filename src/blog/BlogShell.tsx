import { LazyMotion, MotionConfig, domAnimation } from 'framer-motion';
import { useEffect, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useUiSounds } from '../hooks/useUiSounds';
import '../styles/theme.css';

interface Props {
  title: string;
  nav?: ReactNode;
  children: ReactNode;
}

/** Top bar, footer and motion setup shared by the blog pages. */
export default function BlogShell({ title, nav, children }: Props) {
  useUiSounds();
  useEffect(() => {
    document.title = `${title} | Sonit Mehrotra`;
  }, [title]);

  return (
    <LazyMotion features={domAnimation} strict>
      <MotionConfig reducedMotion="user">
        <div className="rpg rpg-page">
          <header className="rpg-topbar">
            <Link to="/" className="rpg-logo">
              SONIT.dev
            </Link>
            {nav && (
              <nav className="rpg-nav" aria-label="Blog">
                {nav}
              </nav>
            )}
            <Link to="/" className="rpg-btn">
              <span aria-hidden="true">←</span> Portfolio
            </Link>
          </header>
          {children}
          <footer className="rpg-footer">
            <Link to="/" className="rpg-btn rpg-btn-primary">
              Back to the portfolio
            </Link>
            <p className="text-sm text-muted">© {new Date().getFullYear()} Sonit Mehrotra</p>
          </footer>
        </div>
      </MotionConfig>
    </LazyMotion>
  );
}
