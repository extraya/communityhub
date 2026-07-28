'use client';

import { FormEvent, useState } from 'react';
import { api } from '../lib/api';
import { Community } from '../lib/types';
import { Modal } from './modal';
import { useToast } from './toast';

interface CommunityFormModalProps {
  open: boolean;
  onClose: () => void;
  onCreated: (community: Community) => void;
}

export function CommunityFormModal({ open, onClose, onCreated }: CommunityFormModalProps) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [isPrivate, setIsPrivate] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const { showToast } = useToast();

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (submitting) return;
    if (name.trim().length < 2) {
      setError('Name must be at least 2 characters.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const created = await api.post<Community>('/communities', { name, description, isPrivate });
      showToast('Community created.', 'success');
      onCreated(created);
      setName('');
      setDescription('');
      setIsPrivate(false);
    } catch {
      showToast('Could not create the community.', 'error');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="New community">
      <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
        <label className="flex flex-col gap-1 text-sm">
          <span>Name</span>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            aria-invalid={Boolean(error)}
            className="rounded-md border border-ink/15 px-3 py-2 focus:border-accent"
          />
          {error && <span className="text-danger">{error}</span>}
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span>Description</span>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={3}
            className="rounded-md border border-ink/15 px-3 py-2 focus:border-accent"
          />
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={isPrivate} onChange={(e) => setIsPrivate(e.target.checked)} />
          Private community (invite only)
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
            {submitting ? 'Creating…' : 'Create community'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
