import { effect, WritableSignal } from '@angular/core';

/**
 * Automatically clears a message signal after `delayMs` milliseconds.
 * Call inside an Angular injection context (e.g. a component constructor).
 */
export function autoDismissSignal(
  sig: WritableSignal<string | null>,
  delayMs = 5000,
): void {
  effect((onCleanup) => {
    const value = sig();
    if (!value) {
      return;
    }
    const timer = setTimeout(() => sig.set(null), delayMs);
    onCleanup(() => clearTimeout(timer));
  });
}
