import { buildUtmUrl } from '../config/site';

export type ToastKind = 'success' | 'error' | 'warning';

export function emitToast(message: string, kind: ToastKind = 'success'): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent('portfolio:toast', { detail: { message, kind } }));
}

export async function copyToClipboard(text: string, label = 'text'): Promise<boolean> {
  if (typeof window === 'undefined') return false;
  let ok = false;
  try {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      await navigator.clipboard.writeText(text);
      ok = true;
    }
  } catch {
    ok = false;
  }

  if (!ok) {
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      const execFn = (document as unknown as Record<string, ((c: string) => boolean) | undefined>)['execCommand'];
      ok = typeof execFn === 'function' ? execFn.call(document, 'copy') : false;
      document.body.removeChild(ta);
    } catch {
      ok = false;
    }
  }

  if (ok) {
    emitToast(`Copied ${label} to clipboard.`, 'success');
  } else {
    emitToast(`Clipboard access unavailable — copy ${label} manually.`, 'error');
  }
  return ok;
}

export function isUtmTrackingEnabled(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    return localStorage.getItem('ridhaant-utm') !== 'off';
  } catch {
    return true;
  }
}

export function trackedHref(url: string, content: string): string {
  return buildUtmUrl(url, content, isUtmTrackingEnabled());
}
