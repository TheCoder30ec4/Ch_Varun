// Small shared helpers for the admin Manage pages.
import { ApiError } from './api';

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/['"]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/** Turn any thrown value into a user-facing message. */
export function errMessage(err: unknown): string {
  if (err instanceof ApiError) {
    if (err.status === 401) return 'Your session expired. Please sign in again.';
    return err.message;
  }
  return 'Could not reach the server. Is the API running?';
}

/** Parse a comma-separated string into a trimmed, de-duped list. */
export function parseList(value: string | null | undefined): string[] {
  if (!value) return [];
  return [...new Set(value.split(',').map(s => s.trim()).filter(Boolean))];
}
