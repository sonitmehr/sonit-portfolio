import { LazyMotion, MotionConfig, domAnimation } from 'framer-motion';
import { useEffect, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useScrollTop } from '../hooks/useScrollTop';
import { useUiSounds } from '../hooks/useUiSounds';
import '../styles/theme.css';

interface Props {
  title: string;
  description?: string;
  children: ReactNode;
}

/** Top bar, footer and motion setup shared by the blog and gaming pages. */
export default function PageShell({ title, description, children }: Props) {
  useUiSounds();
  useScrollTop();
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
