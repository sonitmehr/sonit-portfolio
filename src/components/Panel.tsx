import { m } from 'framer-motion';
import type { ReactNode } from 'react';

interface Props {
  id: string;
  title: string;
  note?: string;
  className?: string;
  children: ReactNode;
}

/** Framed HUD panel. Only the position animates, so content is never hidden. */
export default function Panel({ id, title, note, className = '', children }: Props) {
  return (
    <m.section
      id={id}
      aria-labelledby={`${id}-title`}
      className={`rpg-panel area-${id} p-5 sm:p-7 ${className}`}
      initial={{ y: 18 }}
      whileInView={{ y: 0 }}
      viewport={{ once: true, margin: '0px 0px -60px 0px' }}
      transition={{ duration: 0.45, ease: 'easeOut' }}
    >
      <header className="mb-5 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 id={`${id}-title`} className="rpg-title">
          {title}
        </h2>
        {note && <p className="text-sm text-muted">{note}</p>}
      </header>
      {children}
    </m.section>
  );
}
