import { DetectedObject, SavedScan } from '../types';

const HISTORY_STORAGE_KEY = 'optic-history';
const MAX_HISTORY_ITEMS = 20;

export function loadScanHistory(): SavedScan[] {
  try {
    const raw = localStorage.getItem(HISTORY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is SavedScan =>
        Boolean(item) &&
        typeof item.id === 'string' &&
        typeof item.timestamp === 'number' &&
        typeof item.title === 'string' &&
        typeof item.thumbnailUrl === 'string' &&
        Array.isArray(item.objects)
    );
  } catch {
    return [];
  }
}

export function persistScanHistory(scans: SavedScan[]): SavedScan[] {
  let candidate = scans.slice(0, MAX_HISTORY_ITEMS);
  while (candidate.length > 0) {
    try {
      localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(candidate));
      return candidate;
    } catch {
      // Evict the oldest item if localStorage quota is exceeded.
      candidate = candidate.slice(0, candidate.length - 1);
    }
  }
  try {
    localStorage.setItem(HISTORY_STORAGE_KEY, '[]');
  } catch {
    // ignore storage errors when disabled
  }
  return [];
}

export function createThumbnailDataUrl(imageUrl: string): Promise<string> {
  if (!imageUrl.startsWith('data:image/')) {
    return Promise.resolve(imageUrl);
  }

  return new Promise((resolve) => {
    const img = new Image();
    img.onerror = () => resolve(imageUrl);
    img.onload = () => {
      try {
        const maxDim = 560;
        const scale = Math.min(1, maxDim / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
        canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(imageUrl);
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.72));
      } catch {
        resolve(imageUrl);
      }
    };
    img.src = imageUrl;
  });
}

export function buildScanTitle(objects: DetectedObject[]): string {
  if (objects.length === 0) return 'Untitled Scan';
  if (objects.length === 1) return objects[0].label;
  return `${objects[0].label} + ${objects.length - 1} more`;
}

export function formatScanTimestamp(timestamp: number): string {
  const date = new Date(timestamp);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);

  if (diffMins < 1) return 'Just now';
  if (diffMins < 60) return `${diffMins}m ago`;

  const sameYear = date.getFullYear() === now.getFullYear();
  return date.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    ...(sameYear ? {} : { year: 'numeric' }),
    hour: 'numeric',
    minute: '2-digit',
  });
}
