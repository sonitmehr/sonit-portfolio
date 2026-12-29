import { uploadImage } from '../../../lib/storage';
import type { BlogPhoto } from '../../../types';

interface Size {
  /** The long side, in pixels. */
  size: number;
  quality: number;
}

export const FULL: Size = { size: 2000, quality: 0.85 };
/** For the post cards and the gallery, which show photos about 400px wide. */
export const SMALL: Size = { size: 1000, quality: 0.72 };
/** Stored inside the post itself, so it shows before any photo has loaded. */
const BLUR: Size = { size: 24, quality: 0.6 };

/** Phone photos are large: scale the long side down to `size` and save as JPEG. */
export async function shrink(file: File, { size, quality }: Size) {
  if (!/^image\/(jpeg|png|webp|heic|heif)$/.test(file.type)) return file;
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
    const scale = Math.min(1, size / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, 'image/jpeg', quality),
    );
    if (!blob || blob.size >= file.size) return file;
    return new File([blob], `${file.name.replace(/\.\w+$/, '')}.jpg`, { type: 'image/jpeg' });
  } catch {
    return file;
  }
}

/**
 * Reads an uploaded photo back. The storage bucket must allow this site to
 * read files (CORS). "reload": a copy cached by an <img> can't be read here.
 */
async function readPhoto(url: string) {
  const response = await fetch(url, { cache: 'reload' });
  if (!response.ok) throw new Error(`Photo request failed (${response.status})`);
  const blob = await response.blob();
  return new File([blob], 'photo.jpg', { type: blob.type });
}

/** A tiny copy of the cover as a data: URL, or "" when the photo can't be read. */
export async function makeBlur(url: string) {
  if (!url) return '';
  try {
    const file = await readPhoto(url);
    const tiny = await shrink(file, BLUR);
    if (tiny === file) return '';
    return await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(tiny);
    });
  } catch (err) {
    console.warn('No blurred cover made:', err);
    return '';
  }
}

/**
 * Makes the small copy of a photo uploaded before small copies existed. If the
 * photo can't be read it stays as it is, and pages show the full one.
 */
export async function addThumb(photo: BlogPhoto): Promise<BlogPhoto> {
  if (photo.thumbUrl) return photo;
  try {
    const file = await readPhoto(photo.url);
    const small = await shrink(file, SMALL);
    return small === file ? photo : { ...photo, thumbUrl: await uploadImage(small, 'blog') };
  } catch (err) {
    console.warn('No small copy made:', err);
    return photo;
  }
}

export const photoUrls = ({ url, thumbUrl }: BlogPhoto) => (thumbUrl ? [url, thumbUrl] : [url]);
