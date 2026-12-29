import { LazyMotion, MotionConfig, domAnimation } from 'framer-motion';
import { useEffect, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useScrollPlace } from '../hooks/useScrollPlace';
import { useUiSounds } from '../hooks/useUiSounds';
import '../styles/theme.css';

interface Props {
  title: string;
  description?: string;
  /** The page's heading, when it goes in the top bar. */
  heading?: string;
  /** The button at the bottom of the page. */
  back?: { to: string; label: string };
  children: ReactNode;
}

/** Top bar, footer and motion setup shared by the blog, gaming and credit card pages. */
export default function PageShell({
  title,
  description,
  heading,
  back = { to: '/', label: 'Back to the portfolio' },
  children,
}: Props) {
  useUiSounds();
  useScrollPlace();
  useEffect(() => {
    const before = document.title;
    document.title = `${title} | Sonit Mehrotra`;
    return () => {
      document.title = before;
    };
  }, [title]);
  useEffect(() => {
    const meta = document.querySelector<HTMLMetaElement>('meta[name="description"]');
    if (!meta || !description) return;
    const before = meta.content;
    meta.content = description;
    return () => {
      meta.content = before;
    };
  }, [description]);

  return (
    <LazyMotion features={domAnimation} strict>
      <MotionConfig reducedMotion="user">
        <div className="rpg rpg-page">
          <header className="rpg-topbar">
            <Link to="/" className="rpg-logo">
              SONIT.dev
            </Link>
            {heading && (
              // On phones a long heading needs the logo's room.
              <h1 className={`rpg-topbar-title ${heading.length > 9 ? 'is-long' : ''}`}>
                {heading}
              </h1>
            )}
            <Link to="/" className="rpg-btn">
              <span aria-hidden="true">←</span> Portfolio
            </Link>
          </header>
          {children}
          <footer className="rpg-footer">
            <Link to={back.to} className="rpg-btn rpg-btn-primary">
              {back.label}
            </Link>
            <p className="text-sm text-muted">© {new Date().getFullYear()} Sonit Mehrotra</p>
          </footer>
        </div>
      </MotionConfig>
    </LazyMotion>
  );
}
