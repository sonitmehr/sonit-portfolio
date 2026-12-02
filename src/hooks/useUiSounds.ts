import { useEffect } from 'react';

/**
 * Synthesised hover and click blips, always on. Browsers block audio until the
 * visitor's first click, tap or key press, so the context is created then.
 */
export function useUiSounds() {
  useEffect(() => {
    let context: AudioContext | undefined;
    const start = () => {
      try {
        context ??= new AudioContext();
        if (context.state === 'suspended') void context.resume();
      } catch {
        // No audio support or device. The page works the same without sound.
      }
    };
    const blip = (frequency: number, volume: number) => {
      if (!context) return;
      const now = context.currentTime;
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.type = 'triangle';
      oscillator.frequency.value = frequency;
      gain.gain.setValueAtTime(volume, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.09);
      oscillator.connect(gain).connect(context.destination);
      oscillator.start();
      oscillator.stop(now + 0.1);
    };
    const control = (event: Event) => (event.target as Element).closest?.('.rpg a, .rpg button');
    let clickedAt = -Infinity;
    let hovered: Element | null | undefined;
    const onOver = (event: Event) => {
      const next = control(event);
      // Skipped until audio is running, or the blips would queue up and play at once.
      // A click can move a new control under a still cursor. That is not a hover.
      const settled = event.timeStamp - clickedAt > 250;
      if (next && next !== hovered && settled && context?.state === 'running') blip(520, 0.03);
      hovered = next;
    };
    const onClick = (event: Event) => {
      start();
      clickedAt = event.timeStamp;
      if (control(event)) blip(780, 0.06);
    };
    document.addEventListener('keydown', start);
    document.addEventListener('pointerover', onOver);
    // Capture, so a button that unmounts itself on click is still found.
    document.addEventListener('click', onClick, true);
    return () => {
      document.removeEventListener('keydown', start);
      document.removeEventListener('pointerover', onOver);
      document.removeEventListener('click', onClick, true);
      void context?.close();
    };
  }, []);
}
