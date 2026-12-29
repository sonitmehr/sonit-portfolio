import { useState } from 'react';
import { formatDates } from '../../../blog/useBlog';
import { plural } from '../../../utils';
import Icon from '../Icon';
import Loading from '../Loading';
import Thumb from '../Thumb';
import { useCollection } from '../useCollection';
import { useNotice } from '../useNotice';
import PostEditor from './PostEditor';
import { deletePost, setPublic, type Post } from './posts';
import './BlogAdmin.css';

const SAVED = { published: 'Post published.', draft: 'Saved as a draft.' };

/** Admin > Blog. */
export default function BlogAdmin() {
  const { items, failed } = useCollection<Post>('blogPosts');
  const [editing, setEditing] = useState<Post | 'new'>();
  const { notice, show, save } = useNotice();

  if (!items) return <Loading failed={failed} />;
  const posts = [...items].sort((a, b) => (b.date ?? '').localeCompare(a.date ?? ''));
  const edited = editing === 'new' ? undefined : editing;

  return (
    <div className="md md-stack">
      <div className="md-head">
        <p className="md-note">
          {plural(posts.length, 'post')} on{' '}
          <a className="md-link" href="/blog" target="_blank" rel="noreferrer">
            your blog
          </a>
        </p>
        <button type="button" className="md-btn" onClick={() => setEditing('new')}>
          <Icon name="add" />
          New post
        </button>
      </div>
      {!posts.length && (
        <p className="md-card">
          No posts yet. Write about a trip or a goal you ticked off, and add your photos.
        </p>
      )}
      <div className="md-grid">
        {posts.map((post) => {
          const cover = post.photos?.find(({ url }) => url === post.coverUrl);
          return (
            <article key={post.id} className="md-card">
              <div className="md-media">
                <Thumb src={cover?.thumbUrl || post.coverUrl} icon="article" />
                <div>
                  <h2>{post.title}</h2>
                  <p className="md-note">
                    {[post.date && formatDates(post), post.location].filter(Boolean).join(', ')}
                  </p>
                  <p className="md-note">
                    {post.isPublic ? 'Published' : 'Draft'}
                    {post.photos?.length ? `, ${plural(post.photos.length, 'photo')}` : ''}
                  </p>
                </div>
                <button
                  type="button"
                  className="md-icon-btn"
                  onClick={() => setEditing(post)}
                  aria-haspopup="dialog"
                  aria-label={`Edit ${post.title}`}
                >
                  <Icon name="edit" />
                </button>
              </div>
              <div className="md-actions">
                <button
                  type="button"
                  className="md-btn"
                  onClick={() =>
                    save(
                      setPublic(post.id, !post.isPublic),
                      post.isPublic ? SAVED.draft : SAVED.published,
                    )
                  }
                >
                  {post.isPublic ? 'Make it a draft' : 'Publish'}
                  <span className="md-sr">: {post.title}</span>
                </button>
                {post.isPublic && (
                  <a
                    className="md-btn"
                    href={`/blog/${post.id}`}
                    target="_blank"
                    rel="noreferrer"
                    aria-label={`View ${post.title}`}
                  >
                    View
                  </a>
                )}
              </div>
            </article>
          );
        })}
      </div>
      {editing && (
        <PostEditor
          post={edited}
          onSaved={(isPublic) => show(isPublic ? SAVED.published : SAVED.draft)}
          onDelete={() => save(deletePost(edited!), 'Post deleted.')}
          onClose={() => setEditing(undefined)}
        />
      )}
      {notice}
    </div>
  );
}
