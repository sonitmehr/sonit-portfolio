import { deleteDoc, doc, getDoc, setDoc } from 'firebase/firestore';
import { findMapsLink } from '../../../blog/mapsLink';
import { db } from '../../../lib/firebase';
import { deleteImage } from '../../../lib/storage';
import type { BlogPost } from '../../../types';
import { addThumb, makeBlur, photoUrls } from './photos';

/** A blogPosts document as the admin sees it. */
export interface Post extends BlogPost {
  createdAt?: string;
}

/** What can be typed in, or picked. */
export type Draft = Required<
  Pick<
    BlogPost,
    | 'title'
    | 'date'
    | 'endDate'
    | 'location'
    | 'mapsUrl'
    | 'summary'
    | 'body'
    | 'coverUrl'
    | 'photos'
    | 'isPublic'
  >
>;

/** What a new post starts with. */
export const newDraft = (): Draft => ({
  title: '',
  date: new Date().toISOString().slice(0, 10),
  endDate: '',
  location: '',
  mapsUrl: '',
  summary: '',
  body: '',
  coverUrl: '',
  photos: [],
  isPublic: false,
});

const postDoc = (id: string) => doc(db, 'blogPosts', id);

const slugify = (text: string) =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 60) || 'post';

/** The end of the post's address, such as "three-days-in-coorg-2026-12". */
async function findFreeId({ title, date }: Draft) {
  const base = `${slugify(title)}-${date.slice(0, 7)}`;
  let id = base;
  for (let n = 2; (await getDoc(postDoc(id))).exists(); n++) id = `${base}-${n}`;
  return id;
}

/** Saves a new post, or replaces the one that is given. Returns its id. */
export async function savePost(post: Post | undefined, draft: Draft) {
  const id = post?.id ?? (await findFreeId(draft));
  const photos = await Promise.all(draft.photos.map(addThumb));
  const { title, date, endDate, coverUrl, isPublic } = draft;
  const cover = photos.find(({ url }) => url === coverUrl);
  const hasSameCover = post?.coverUrl === coverUrl;
  const coverBlur =
    (hasSameCover && post.coverBlur) || (await makeBlur(cover?.thumbUrl || coverUrl));
  const now = new Date().toISOString();
  await setDoc(postDoc(id), {
    title: title.trim(),
    date,
    endDate: endDate > date ? endDate : '',
    location: draft.location.trim(),
    mapsUrl: findMapsLink(draft.mapsUrl),
    summary: draft.summary.trim(),
    body: draft.body.trim(),
    coverUrl,
    coverBlur,
    photos: photos.map(({ url, caption = '', thumbUrl }) => ({
      url,
      caption: caption.trim(),
      ...(thumbUrl && { thumbUrl }),
    })),
    isPublic,
    createdAt: post?.createdAt || now,
    updatedAt: now,
  });
  return id;
}

export const setPublic = (id: string, isPublic: boolean) =>
  setDoc(postDoc(id), { isPublic, updatedAt: new Date().toISOString() }, { merge: true });

/** Deletes a post with its photos. */
export async function deletePost({ id, coverUrl, photos = [] }: Post) {
  await deleteDoc(postDoc(id));
  const urls = new Set([coverUrl ?? '', ...photos.flatMap(photoUrls)]);
  await Promise.all([...urls].map(deleteImage));
}
