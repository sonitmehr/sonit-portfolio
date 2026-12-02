import { createElement, useEffect, useRef, useState } from 'react';
import { usableUrl, whenIdle } from '../utils';

interface Props {
  name: string;
  imageUrl: string;
  modelUrl?: string;
}

/**
 * Always shows the 2D image first. With a model, the viewer loads after the page
 * is idle on desktop, or on tap on mobile. Any failure leaves the image in place.
 */
export default function Avatar3D({ name, imageUrl, modelUrl }: Props) {
  const model = usableUrl(modelUrl);
  const viewer = useRef<HTMLElement>(null);
  const [wanted, setWanted] = useState(false);
  const [ready, setReady] = useState(false);
  const [status, setStatus] = useState<'loading' | 'loaded' | 'failed'>('loading');
  const tapToLoad = window.matchMedia('(max-width: 767px)').matches;
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  useEffect(() => {
    if (model && !tapToLoad) return whenIdle(() => setWanted(true));
  }, [model, tapToLoad]);

  useEffect(() => {
    if (!wanted) return;
    let active = true;
    import('@google/model-viewer')
      .then(() => active && setReady(true))
      .catch(() => active && setStatus('failed'));
    return () => {
      active = false;
    };
  }, [wanted]);

  useEffect(() => {
    const element = viewer.current;
    if (!ready || !element) return;
    const onLoad = () => {
      setStatus('loaded');
      const animated = element as HTMLElement & {
        availableAnimations?: string[];
        play?: () => void;
      };
      if (animated.availableAnimations?.length && !still) animated.play?.();
    };
    const onError = () => setStatus('failed');
    element.addEventListener('load', onLoad);
    element.addEventListener('error', onError);
    return () => {
      element.removeEventListener('load', onLoad);
      element.removeEventListener('error', onError);
    };
  }, [ready, still]);

  const show3D = model && ready && status !== 'failed';
  return (
    <div className="rpg-avatar">
      {status !== 'loaded' && (
        <img src={imageUrl} alt={`Portrait of ${name}`} width={400} height={400} />
      )}
      {show3D &&
        createElement('model-viewer', {
          ref: viewer,
          src: model,
          poster: imageUrl,
          alt: `3D model of ${name}`,
          'camera-controls': '',
          'touch-action': 'pan-y',
          loading: 'lazy',
          ...(still ? {} : { 'auto-rotate': '' }),
        })}
      {model && tapToLoad && !wanted && (
        <button type="button" className="rpg-avatar-tap" onClick={() => setWanted(true)}>
          View 3D
        </button>
      )}
    </div>
  );
}
