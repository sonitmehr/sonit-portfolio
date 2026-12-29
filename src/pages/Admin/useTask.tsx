import { useState } from 'react';

/** Runs something that takes a moment, and then shows how it went. */
export function useTask() {
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ text: string; failed?: boolean }>();

  const run = async (task: () => Promise<string>) => {
    setBusy(true);
    setResult(undefined);
    try {
      setResult({ text: await task() });
    } catch (err) {
      setResult({ text: (err as Error).message, failed: true });
    } finally {
      setBusy(false);
    }
  };

  const message = result && (
    <p
      className={`md-message ${result.failed ? 'is-failed' : ''}`}
      role={result.failed ? 'alert' : 'status'}
    >
      {result.text}
    </p>
  );
  return { busy, run, message };
}
