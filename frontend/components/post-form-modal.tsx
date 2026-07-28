'use client';

import { FormEvent, useEffect, useState } from 'react';
import { api } from '../lib/api';
import { Post } from '../lib/types';
import { Modal } from './modal';
import { useToast } from './toast';

interface PostFormModalProps {
  open: boolean;
  post: Post | null;
  communityId: string;
  onClose: () => void;
  onSaved: (post: Post) => void;
}

export function PostFormModal({ open, post, communityId, onClose, onSaved }: PostFormModalProps) {
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [errors, setErrors] = useState<{ title?: string; body?: string }>({});
  const [submitting, setSubmitting] = useState(false);
  const { showToast } = useToast();

  useEffect(() => {
    if (open) {
      setTitle(post?.title ?? '');
      setBody(post?.body ?? '');
      setErrors({});
    }
  }, [open, post]);

  function validate() {
    const next: typeof errors = {};
    if (title.trim().length === 0) next.title = 'Title is required.';
    else if (title.length > 200) next.title = 'Title must be 200 characters or fewer.';
    if (body.trim().length === 0) next.body = 'Post content is required.';
    setErrors(next);
    return Object.keys(next).length === 0;
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (submitting) return; // protection against double submission
    if (!validate()) return;

    setSubmitting(true);
    try {
      const saved = post
        ? await api.patch<Post>(`/posts/${post.id}`, { title, body })
        : await api.post<Post>(`/communities/${communityId}/posts`, { title, body });
      showToast(post ? 'Post updated.' : 'Post published.', 'success');
      onSaved(saved);
    } catch {
      showToast('Could not save the post. Please try again.', 'error');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal open={open} onClose={onClose} title={post ? 'Edit post' : 'New post'}>
      <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
        <label className="flex flex-col gap-1 text-sm">
          <span>Title</span>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            aria-invalid={Boolean(errors.title)}
            aria-describedby={errors.title ? 'title-error' : undefined}
            className="rounded-md border border-ink/15 px-3 py-2 focus:border-accent"
          />
          {errors.title && (
            <span id="title-error" className="text-danger">
              {errors.title}
            </span>
          )}
        </label>

        <label className="flex flex-col gap-1 text-sm">
          <span>What's on your mind?</span>
          <textarea
            value={body}
            onChange={(e) => setBody(e.target.value)}
            rows={5}
            aria-invalid={Boolean(errors.body)}
            aria-describedby={errors.body ? 'body-error' : undefined}
            className="rounded-md border border-ink/15 px-3 py-2 focus:border-accent"
          />
          {errors.body && (
            <span id="body-error" className="text-danger">
              {errors.body}
            </span>
          )}
        </label>

        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="rounded-md px-4 py-2 text-sm text-ink/70 hover:bg-ink/5">
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="rounded-md bg-accent px-4 py-2 text-sm font-medium text-white hover:bg-accent/90 disabled:opacity-50"
          >
            {submitting ? 'Saving…' : post ? 'Save changes' : 'Publish'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
