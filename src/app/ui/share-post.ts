import { DestroyRef, inject, signal } from '@angular/core';
import { CANONICAL_ORIGIN } from '../data/slug-utils';

export function createShareController() {
  const destroyRef = inject(DestroyRef);
  const copied = signal(false);
  let timerId: ReturnType<typeof setTimeout> | null = null;

  destroyRef.onDestroy(() => {
    if (timerId !== null) {
      clearTimeout(timerId);
      timerId = null;
    }
  });

  async function share(title: string, originalPath: string): Promise<void> {
    const url = `${CANONICAL_ORIGIN}${originalPath}`;
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({ title, url });
        return;
      } catch {
        // Fallback to clipboard copy if user dismissed native share
      }
    }
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      try {
        await navigator.clipboard.writeText(url);
        copied.set(true);
        if (timerId !== null) {
          clearTimeout(timerId);
        }
        timerId = setTimeout(() => {
          copied.set(false);
          timerId = null;
        }, 1800);
      } catch {
        // Ignore clipboard errors in restricted contexts
      }
    }
  }

  return { copied, share };
}
