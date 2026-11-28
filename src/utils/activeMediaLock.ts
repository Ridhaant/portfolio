/**
 * Coordinates heavy active runtimes (WebGL 3D canvases and product demo videos)
 * so at most one heavy animation or video runs at a time across the viewport.
 */

type YieldHandler = () => void;

const listeners = new Map<string, YieldHandler>();
let currentOwner: string | null = null;

export function claimActiveMedia(id: string, onYield: YieldHandler): void {
  if (typeof window === 'undefined') return;
  listeners.set(id, onYield);
  if (currentOwner && currentOwner !== id) {
    const prevYield = listeners.get(currentOwner);
    try {
      prevYield?.();
    } catch {
      // ignore yielded listener errors
    }
  }
  currentOwner = id;
}

export function releaseActiveMedia(id: string): void {
  if (currentOwner === id) {
    currentOwner = null;
  }
  listeners.delete(id);
}

export function getActiveMediaOwner(): string | null {
  return currentOwner;
}
