'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../lib/api';
import { CursorPage, Post } from '../lib/types';
import { PostCard } from './post-card';
import { PostFormModal } from './post-form-modal';

interface InfiniteFeedProps {
  communityId: string;
  canCreate: boolean;
  canEditAny: boolean;
  canDeleteAny: boolean;
  currentUserId?: string;
}

function PostSkeleton() {
  return (
    <div className="animate-pulse rounded-lg border border-ink/10 bg-white p-5">
      <div className="mb-3 h-3 w-1/3 rounded bg-ink/10" />
      <div className="mb-2 h-4 w-2/3 rounded bg-ink/10" />
      <div className="h-3 w-full rounded bg-ink/10" />
    </div>
  );
}

export function InfiniteFeed({ communityId, canCreate, canEditAny, canDeleteAny, currentUserId }: InfiniteFeedProps) {
  const [posts, setPosts] = useState<Post[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(true);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editingPost, setEditingPost] = useState<Post | null | 'new'>(null);
  const sentinelRef = useRef<HTMLDivElement>(null);

  const loadMore = useCallback(
    async (reset = false) => {
      setLoading(true);
      setError(null);
      try {
        const query = new URLSearchParams({ limit: '10', ...(cursor && !reset ? { cursor } : {}) });
        const page = await api.get<CursorPage<Post>>(`/communities/${communityId}/posts?${query.toString()}`);
        setPosts((prev) => (reset ? page.data : [...prev, ...page.data]));
        setCursor(page.nextCursor);
        setHasMore(Boolean(page.nextCursor));
      } catch {
        setError('Could not load posts. Check your connection and try again.');
      } finally {
        setLoading(false);
      }
    },
    [communityId, cursor],
  );

  useEffect(() => {
    setPosts([]);
    setCursor(null);
    setHasMore(true);
    loadMore(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [communityId]);

  useEffect(() => {
    const el = sentinelRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting && hasMore && !loading) loadMore();
      },
      { rootMargin: '200px' },
    );
    observer.observe(el);
    return () => observer.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasMore, loading, cursor]);

  return (
    <div>
      {canCreate && (
        <button
          onClick={() => setEditingPost('new')}
          className="mb-4 rounded-md bg-accent px-4 py-2 text-sm font-medium text-white hover:bg-accent/90"
        >
          New post
        </button>
      )}

      <div className="flex flex-col gap-3">
        {posts.map((post) => (
          <PostCard
            key={post.id}
            post={post}
            canEditAny={canEditAny}
            canDeleteAny={canDeleteAny}
            currentUserId={currentUserId}
            onEdit={setEditingPost}
            onDeleted={(id) => setPosts((prev) => prev.filter((p) => p.id !== id))}
          />
        ))}

        {loading && posts.length === 0 && (
          <>
            <PostSkeleton />
            <PostSkeleton />
            <PostSkeleton />
          </>
        )}

        {!loading && posts.length === 0 && !error && (
          <div className="rounded-lg border border-dashed border-ink/20 p-8 text-center text-sm text-ink/60">
            No posts yet. {canCreate ? 'Be the first to share an update.' : 'Check back soon.'}
          </div>
        )}

        {error && (
          <div className="rounded-lg border border-danger/30 bg-red-50 p-4 text-sm text-danger">
            {error}{' '}
            <button onClick={() => loadMore(posts.length === 0)} className="underline">
              Retry
            </button>
          </div>
        )}

        {loading && posts.length > 0 && <PostSkeleton />}

        {!hasMore && posts.length > 0 && (
          <p className="py-4 text-center text-sm text-ink/40">You've reached the end of the feed.</p>
        )}
      </div>

      <div ref={sentinelRef} aria-hidden className="h-1" />

      <PostFormModal
        open={editingPost !== null}
        post={editingPost === 'new' ? null : editingPost}
        communityId={communityId}
        onClose={() => setEditingPost(null)}
        onSaved={(saved) => {
          setPosts((prev) => {
            const exists = prev.some((p) => p.id === saved.id);
            return exists ? prev.map((p) => (p.id === saved.id ? saved : p)) : [saved, ...prev];
          });
          setEditingPost(null);
        }}
      />
    </div>
  );
}
