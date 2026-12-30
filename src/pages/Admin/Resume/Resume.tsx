import { useEffect, useState } from 'react';
import { dayOf, timeOf } from '../../../../functions/shared.mjs';
import { formatDate, formatTime } from '../Growth/format';
import { TextArea } from '../fields';
import Icon from '../Icon';
import Loading from '../Loading';
import { useTask } from '../useTask';
import { loadPublished, makePdf, publish, RESUME_URL, type Published } from './pdf';
import './Resume.css';

/** A PDF and the code it was made from. */
interface Made {
  latex: string;
  pdf: Blob;
  url: string;
}

/** Admin > Resume: paste LaTeX code, and the site has the new PDF. */
export default function Resume() {
  const [state, setState] = useState<'loading' | 'failed' | 'ready'>('loading');
  const [published, setPublished] = useState<Published>();
  const [latex, setLatex] = useState('');
  const [made, setMade] = useState<Made>();
  const { busy, run, message } = useTask();

  useEffect(() => {
    loadPublished().then(
      (found) => {
        setPublished(found);
        setLatex(found?.latex ?? '');
        setState('ready');
      },
      (err) => {
        console.warn('Resume not loaded:', err);
        setState('failed');
      },
    );
  }, []);

  useEffect(() => () => URL.revokeObjectURL(made?.url ?? ''), [made]);

  if (state !== 'ready') return <Loading failed={state === 'failed'} />;

  const make = async () => {
    // What was just previewed doesn't have to be made again.
    if (made?.latex === latex) return made.pdf;
    const pdf = await makePdf(latex);
    setMade({ latex, pdf, url: URL.createObjectURL(pdf) });
    return pdf;
  };
  const preview = () =>
    run(async () => {
      await make();
      return '';
    });
  const goLive = () =>
    run(async () => {
      setPublished(await publish(latex, await make()));
      return 'Published. The download button on your site gives this resume now.';
    });

  const isEmpty = !latex.trim();
  const publishedAt = published?.publishedAt;

  return (
    <div className="md md-grid">
      <section className="md-card" aria-labelledby="re-code">
        <h2 id="re-code">LaTeX code</h2>
        <p className="md-note">
          {publishedAt
            ? `On your site since ${formatDate(dayOf(publishedAt))}, ${formatTime(timeOf(publishedAt))}.`
            : 'Nothing has been published from here yet.'}{' '}
          <a className="md-link" href={RESUME_URL} download>
            Download the one on your site
          </a>
        </p>
        <TextArea
          label="Code"
          className="re-code"
          rows={20}
          wrap="off"
          spellCheck={false}
          autoCapitalize="off"
          autoCorrect="off"
          value={latex}
          onChange={setLatex}
          hint="All of it, from \documentclass to \end{document}. Only you can see the code."
        />
        <div className="md-actions">
          <button
            type="button"
            className="md-btn is-filled"
            disabled={busy || isEmpty}
            onClick={goLive}
          >
            Publish
          </button>
          <button type="button" className="md-btn" disabled={busy || isEmpty} onClick={preview}>
            Preview
          </button>
        </div>
        {busy ? (
          <p className="md-note" role="status">
            Making the PDF. This takes a few seconds…
          </p>
        ) : (
          message
        )}
      </section>

      <section className="md-card" aria-labelledby="re-pdf">
        <div className="md-head">
          <h2 id="re-pdf">PDF</h2>
          {made && (
            <a className="md-btn" href={made.url} target="_blank" rel="noopener noreferrer">
              Open
              <Icon name="newTab" />
            </a>
          )}
        </div>
        {!made && (
          <p className="md-note">Preview shows the PDF here and changes nothing on your site.</p>
        )}
        {made && made.latex !== latex && (
          <p className="md-note">The code has changed since this PDF was made.</p>
        )}
        {made &&
          (navigator.pdfViewerEnabled ? (
            <iframe className="re-pdf" src={made.url} title="Your resume" />
          ) : (
            <p className="md-note">This browser can’t show a PDF here. Open it instead.</p>
          ))}
      </section>
    </div>
  );
}
