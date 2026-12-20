import { useEffect, useRef, useState } from "react";
import { collection, deleteDoc, doc, getDoc, getDocs, onSnapshot, setDoc } from "firebase/firestore";
import { db } from "../../../lib/firebase";
import { deleteImage, uploadImage } from "../../../lib/storage";
import "../BucketList/BucketList.css";
import "./BlogAdmin.css";

const today = () => new Date().toISOString().slice(0, 10);
const EMPTY = {
  title: "",
  date: today(),
  location: "",
  goalId: "",
  summary: "",
  body: "",
  coverUrl: "",
  photos: [],
  isPublic: false,
};

const slugify = (text) =>
  text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60) || "post";

/** Phone photos are large: scale to 2000px on the long side and save as JPEG. */
async function shrink(file) {
  if (!/^image\/(jpeg|png|webp|heic|heif)$/.test(file.type)) return file;
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
    const scale = Math.min(1, 2000 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext("2d").drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.85));
    if (!blob || blob.size >= file.size) return file;
    return new File([blob], file.name.replace(/\.\w+$/, "") + ".jpg", { type: "image/jpeg" });
  } catch {
    return file;
  }
}

const BlogAdmin = () => {
  const [posts, setPosts] = useState([]);
  const [goals, setGoals] = useState([]);
  const [editing, setEditing] = useState(null); // null | "new" | post id
  const [form, setForm] = useState(EMPTY);
  const [uploading, setUploading] = useState("");
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [toast, setToast] = useState("");
  // Uploaded during this edit, and removed from the saved post: cleaned up on cancel or save.
  const added = useRef([]);
  const removed = useRef([]);
  const fileInput = useRef(null);

  useEffect(() => {
    const unsub = onSnapshot(
      collection(db, "blogPosts"),
      (snap) => {
        const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        setPosts(list.sort((a, b) => (b.date || "").localeCompare(a.date || "")));
      },
      (err) => console.warn("Could not load posts:", err.message)
    );
    getDocs(collection(db, "bucketList"))
      .then((snap) =>
        setGoals(
          snap.docs
            .map((d) => ({ id: d.id, ...d.data() }))
            .sort((a, b) => (a.title || "").localeCompare(b.title || ""))
        )
      )
      .catch((err) => console.warn("Could not load goals:", err.message));
    return () => unsub();
  }, []);

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(""), 3500);
  };

  const openEditor = (post) => {
    added.current = [];
    removed.current = [];
    setForm(post ? { ...EMPTY, ...post, photos: post.photos || [] } : { ...EMPTY, date: today() });
    setEditing(post ? post.id : "new");
  };

  const closeEditor = async () => {
    const leftovers = added.current;
    setEditing(null);
    await Promise.all(leftovers.map(deleteImage));
  };

  const set = (patch) => setForm((prev) => ({ ...prev, ...patch }));

  const onFiles = async (event) => {
    const files = [...event.target.files];
    event.target.value = "";
    for (const [i, file] of files.entries()) {
      setUploading(`Uploading ${i + 1} of ${files.length}…`);
      try {
        const url = await uploadImage(await shrink(file), "blog");
        added.current.push(url);
        setForm((prev) => ({
          ...prev,
          coverUrl: prev.coverUrl || url,
          photos: [...prev.photos, { url, caption: "" }],
        }));
      } catch (err) {
        console.warn("Upload failed:", err);
        showToast(
          err?.code === "storage/unauthorized"
            ? "Firebase refused the upload. Are the storage rules deployed?"
            : `Could not upload ${file.name}`
        );
      }
    }
    setUploading("");
  };

  const removePhoto = (url) => {
    if (added.current.includes(url)) {
      added.current = added.current.filter((u) => u !== url);
      deleteImage(url);
    } else {
      removed.current.push(url);
    }
    setForm((prev) => {
      const photos = prev.photos.filter((p) => p.url !== url);
      return { ...prev, photos, coverUrl: prev.coverUrl === url ? photos[0]?.url || "" : prev.coverUrl };
    });
  };

  const movePhoto = (index, step) =>
    setForm((prev) => {
      const photos = [...prev.photos];
      const target = index + step;
      if (target < 0 || target >= photos.length) return prev;
      [photos[index], photos[target]] = [photos[target], photos[index]];
      return { ...prev, photos };
    });

  const onGoal = (goalId) => {
    const goal = goals.find((g) => g.id === goalId);
    set({ goalId, location: form.location || goal?.location || "" });
  };

  const save = async (event) => {
    event.preventDefault();
    if (!form.title.trim() || !form.date || uploading) return;
    setSaving(true);
    try {
      let id = editing;
      if (editing === "new") {
        const base = `${slugify(form.title)}-${form.date.slice(0, 7)}`;
        id = base;
        for (let n = 2; (await getDoc(doc(db, "blogPosts", id))).exists(); n++) id = `${base}-${n}`;
      }
      const now = new Date().toISOString();
      const original = posts.find((p) => p.id === id);
      await setDoc(doc(db, "blogPosts", id), {
        title: form.title.trim(),
        date: form.date,
        location: form.location.trim(),
        goalId: form.goalId || "",
        summary: form.summary.trim(),
        body: form.body.trim(),
        coverUrl: form.coverUrl || "",
        photos: form.photos.map((p) => ({ url: p.url, caption: (p.caption || "").trim() })),
        isPublic: Boolean(form.isPublic),
        createdAt: original?.createdAt || now,
        updatedAt: now,
      });
      const stale = removed.current;
      added.current = [];
      removed.current = [];
      setEditing(null);
      showToast(form.isPublic ? "Post published" : "Draft saved");
      await Promise.all(stale.map(deleteImage));
    } catch (err) {
      console.warn("Could not save post:", err);
      showToast(
        err?.code === "permission-denied"
          ? "Firebase refused the save. Are the blog rules deployed, and are you signed in as admin?"
          : "Could not save the post. Check your connection and try again."
      );
    }
    setSaving(false);
  };

  const togglePublic = async (post) => {
    try {
      await setDoc(
        doc(db, "blogPosts", post.id),
        { isPublic: !post.isPublic, updatedAt: new Date().toISOString() },
        { merge: true }
      );
      showToast(post.isPublic ? "Moved back to drafts" : "Post published");
    } catch (err) {
      console.warn("Could not change visibility:", err);
    }
  };

  const confirmDelete = async () => {
    const post = deleteTarget;
    setDeleteTarget(null);
    try {
      await deleteDoc(doc(db, "blogPosts", post.id));
      const urls = new Set([post.coverUrl, ...(post.photos || []).map((p) => p.url)].filter(Boolean));
      await Promise.all([...urls].map(deleteImage));
      showToast("Post deleted");
    } catch (err) {
      console.warn("Could not delete post:", err);
    }
  };

  const goalTitle = (id) => goals.find((g) => g.id === id)?.title;

  return (
    <div className="bucket-list-container">
      {toast && (
        <div className="xp-notification-float">
          <span>{toast}</span>
        </div>
      )}

      <div className="bucket-header-row">
        <div className="bucket-header-left">
          <h2><span>📝</span> Blog</h2>
          <p>
            Write posts with photos for <a href="/blog" target="_blank" rel="noreferrer">sonitmehrotra.com/blog</a>.
            Drafts stay private until you publish them.
          </p>
        </div>
        <button className="add-goal-btn" onClick={() => openEditor(null)}>
          <span>+</span> New Post
        </button>
      </div>

      {posts.length === 0 ? (
        <div className="blog-empty">
          <div style={{ fontSize: "40px", marginBottom: "10px" }}>📸</div>
          <h3>No posts yet</h3>
          <p>Write about a trip or a goal you ticked off, and add your photos.</p>
          <button className="add-goal-btn" onClick={() => openEditor(null)}>+ Write the first post</button>
        </div>
      ) : (
        <div className="bucket-items-grid">
          {posts.map((post) => (
            <div key={post.id} className="bucket-card">
              {post.coverUrl && <img src={post.coverUrl} alt="" className="card-image-preview" />}
              <div className="card-body">
                <h4 className="card-title">{post.title}</h4>
                <div style={{ fontSize: "12px", color: "rgba(255,255,255,0.6)", margin: "6px 0 8px" }}>
                  {[post.date, post.location].filter(Boolean).join(" · ")}
                </div>
                {post.summary && <p className="card-description">{post.summary}</p>}
                <div className="card-tags-row">
                  <span className={post.isPublic ? "public-tag" : "priority-tag"}>
                    {post.isPublic ? "Published 🌐" : "Draft 🔒"}
                  </span>
                  {post.photos?.length > 0 && <span className="xp-tag">{post.photos.length} photos</span>}
                  {post.goalId && goalTitle(post.goalId) && (
                    <span className="diff-badge">{goalTitle(post.goalId)}</span>
                  )}
                </div>
                <div className="card-bottom-bar">
                  <button className="card-action-btn" onClick={() => togglePublic(post)}>
                    {post.isPublic ? "🌐 Published" : "🔒 Draft"}
                  </button>
                  <div className="card-actions-right">
                    {post.isPublic && (
                      <a className="card-action-btn" href={`/blog/${post.id}`} target="_blank" rel="noreferrer">
                        View
                      </a>
                    )}
                    <button className="card-action-btn" onClick={() => openEditor(post)}>✏️ Edit</button>
                    <button className="card-action-btn delete" onClick={() => setDeleteTarget(post)} title="Delete post">
                      🗑️
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {editing && (
        <div className="gamification-modal-backdrop">
          <div className="gamification-modal-card blog-editor" onClick={(e) => e.stopPropagation()}>
            <div className="blog-editor-head">
              <h3>{editing === "new" ? "New Post" : "Edit Post"}</h3>
              <button type="button" onClick={closeEditor} aria-label="Close">✕</button>
            </div>

            <form onSubmit={save}>
              <div className="modal-form-grid">
                <div className="form-group-full">
                  <label className="form-label" htmlFor="post-title">Title *</label>
                  <input id="post-title" className="form-input" required value={form.title}
                    onChange={(e) => set({ title: e.target.value })} placeholder="e.g. Three days in Coorg" />
                </div>

                <div className="form-group-half">
                  <label className="form-label" htmlFor="post-date">Date *</label>
                  <input id="post-date" type="date" className="form-input" required value={form.date}
                    onChange={(e) => set({ date: e.target.value })} />
                </div>

                <div className="form-group-half">
                  <label className="form-label" htmlFor="post-location">Location</label>
                  <input id="post-location" className="form-input" value={form.location}
                    onChange={(e) => set({ location: e.target.value })} placeholder="e.g. Kodagu, Karnataka" />
                </div>

                <div className="form-group-full">
                  <label className="form-label" htmlFor="post-goal">Bucket list goal (optional)</label>
                  <select id="post-goal" className="form-select" value={form.goalId} onChange={(e) => onGoal(e.target.value)}>
                    <option value="">None</option>
                    {goals.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.title}{g.status === "completed" ? " ✔" : ""}{g.isPublic ? "" : " (private)"}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="form-group-full">
                  <label className="form-label" htmlFor="post-summary">Summary</label>
                  <textarea id="post-summary" className="form-textarea" rows={2} value={form.summary}
                    onChange={(e) => set({ summary: e.target.value })}
                    placeholder="One or two lines shown on the post card." />
                </div>

                <div className="form-group-full">
                  <label className="form-label" htmlFor="post-body">Story</label>
                  <textarea id="post-body" className="form-textarea blog-body-input" value={form.body}
                    onChange={(e) => set({ body: e.target.value })}
                    placeholder="Write the post. Leave a blank line between paragraphs." />
                </div>

                <div className="form-group-full">
                  <span className="form-label">Photos</span>
                  <input ref={fileInput} type="file" accept="image/*" multiple hidden onChange={onFiles} />
                  <button type="button" className="card-action-btn blog-add-photos"
                    onClick={() => fileInput.current?.click()} disabled={Boolean(uploading)}>
                    {uploading || "📷 Add photos"}
                  </button>
                  {form.photos.length > 0 && (
                    <ul className="blog-photo-list">
                      {form.photos.map((photo, i) => (
                        <li key={photo.url} className={form.coverUrl === photo.url ? "is-cover" : ""}>
                          <img src={photo.url} alt="" />
                          <input className="form-input" value={photo.caption}
                            aria-label={`Caption for photo ${i + 1}`} placeholder="Caption (optional)"
                            onChange={(e) => set({
                              photos: form.photos.map((p) => (p.url === photo.url ? { ...p, caption: e.target.value } : p)),
                            })} />
                          <div className="blog-photo-actions">
                            <button type="button" onClick={() => set({ coverUrl: photo.url })} disabled={form.coverUrl === photo.url}>
                              {form.coverUrl === photo.url ? "★ Cover" : "☆ Make cover"}
                            </button>
                            <button type="button" onClick={() => movePhoto(i, -1)} disabled={i === 0} aria-label="Move earlier">←</button>
                            <button type="button" onClick={() => movePhoto(i, 1)} disabled={i === form.photos.length - 1} aria-label="Move later">→</button>
                            <button type="button" onClick={() => removePhoto(photo.url)} aria-label="Remove photo">🗑️</button>
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <div className="form-group-full" style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                  <label className="switch-label">
                    <input type="checkbox" checked={form.isPublic} onChange={(e) => set({ isPublic: e.target.checked })} />
                    <span className="switch-slider" />
                  </label>
                  <span style={{ fontSize: "13px", color: "#fff" }}>Published (visible on the blog)</span>
                </div>
              </div>

              <div className="blog-editor-actions">
                <button type="button" className="blog-btn-secondary" onClick={closeEditor}>Cancel</button>
                <button type="submit" className="blog-btn-primary" disabled={saving || Boolean(uploading)}>
                  {saving ? "Saving…" : form.isPublic ? "Publish" : "Save draft"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {deleteTarget && (
        <div className="gamification-modal-backdrop" onClick={() => setDeleteTarget(null)}>
          <div className="gamification-modal-card" onClick={(e) => e.stopPropagation()} style={{ maxWidth: "420px" }}>
            <h3 style={{ margin: "0 0 10px", fontSize: "18px", color: "#ff6b6b" }}>Delete post?</h3>
            <p style={{ color: "rgba(255,255,255,0.7)", fontSize: "13px", lineHeight: 1.4, margin: "0 0 20px" }}>
              <strong>&ldquo;{deleteTarget.title}&rdquo;</strong> and its {deleteTarget.photos?.length || 0} photos will be deleted for good.
            </p>
            <div className="blog-editor-actions">
              <button type="button" className="blog-btn-secondary" onClick={() => setDeleteTarget(null)}>Cancel</button>
              <button type="button" className="blog-btn-danger" onClick={confirmDelete}>Delete</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default BlogAdmin;
