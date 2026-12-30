import { doc, getDoc, setDoc } from 'firebase/firestore';
import { ref, uploadBytes } from 'firebase/storage';
import { clock } from '../../../../functions/shared.mjs';
import { db, storage } from '../../../lib/firebase';
import { databaseId } from '../../../lib/firebaseApp';
import { callFunction } from '../Growth/useGrowth';

const NAME = 'Sonit_Mehrotra_Resume.pdf';

/** The resume's address on the site. firebase.json sends it on to the file in Storage. */
export const RESUME_URL = `/${NAME}`;

/** What is on the site, in resume/latex. */
export interface Published {
  latex: string;
  publishedAt: string;
}

const publishedDoc = doc(db, 'resume', 'latex');

export const loadPublished = async () =>
  (await getDoc(publishedDoc)).data() as Published | undefined;

/** Runs the cloud function in functions-resume. Throws what is wrong with the code. */
export async function makePdf(latex: string) {
  const { pdf, error } = await callFunction<{ pdf?: string; error?: string }>('compileResume', {
    latex,
  });
  if (!pdf) throw new Error(error);
  const bytes = Uint8Array.from(atob(pdf), (char) => char.charCodeAt(0));
  return new Blob([bytes], { type: 'application/pdf' });
}

/** Puts the PDF on the site in place of the last one, and keeps the code it was made from. */
export async function publish(latex: string, pdf: Blob): Promise<Published> {
  // The test site has a database of its own, but its uploads go to the live site.
  if (databaseId) {
    throw new Error(
      'Not published. This is the test site, and it would replace the resume on your real one.',
    );
  }
  const published = { latex, publishedAt: clock() };
  try {
    await uploadBytes(ref(storage, NAME), pdf, {
      contentType: 'application/pdf',
      // Makes browsers save it. The "download" of a link doesn't work for files on other domains.
      contentDisposition: `attachment; filename="${NAME}"`,
      // Browsers ask for the latest one every time.
      cacheControl: 'no-cache',
    });
    await setDoc(publishedDoc, published);
  } catch (err) {
    console.warn('Resume not published:', err);
    throw new Error('That couldn’t be published. Please try again.');
  }
  return published;
}
