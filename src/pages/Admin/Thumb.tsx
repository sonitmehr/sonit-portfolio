import { useState } from 'react';
import Icon, { type IconName } from './Icon';

interface Props {
  src?: string | null;
  /** Shown without a picture, or when it can't be loaded. */
  icon: IconName;
  className?: string;
}

/** A small picture. The text next to it says what it shows. */
export default function Thumb({ src, icon, className = '' }: Props) {
  const [broken, setBroken] = useState<string>();
  if (!src || src === broken) {
    return (
      <span className={`md-thumb ${className}`}>
        <Icon name={icon} />
      </span>
    );
  }
  return (
    <img
      className={`md-thumb ${className}`}
      src={src}
      alt=""
      loading="lazy"
      onError={() => setBroken(src)}
    />
  );
}
