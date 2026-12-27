import type { AdSettings } from './site-settings-store';

/**
 * Returns all valid configured Direct Links (download links prioritized for download steps,
 * falling back to the primary adsterraDirectLink so every slot always has a live link if at least one is configured).
 */
export function getDownloadDirectLinksPool(settings: AdSettings): string[] {
  const pool: string[] = [];
  const seen = new Set<string>();

  for (const url of settings.downloadDirectLinks ?? []) {
    const clean = url.trim();
    if (clean && !seen.has(clean)) {
      seen.add(clean);
      pool.push(clean);
    }
  }

  const primary = settings.adsterraDirectLink?.trim();
  if (primary && !seen.has(primary)) {
    seen.add(primary);
    pool.push(primary);
  }

  return pool;
}

export function pickDownloadDirectLink(
  settings: AdSettings,
  slotIndex = 0
): string | null {
  if (!settings.downloadAdsEnabled) return null;
  const pool = getDownloadDirectLinksPool(settings);
  if (pool.length === 0) return null;
  return pool[Math.abs(slotIndex) % pool.length] ?? pool[0];
}

/**
 * Safely opens an Adsterra Direct Link in a new tab synchronously inside a click handler
 * without calling window.open (avoids popup blockers & iframe sandbox restrictions).
 */
export function openAdDirectLink(url: string | null | undefined): boolean {
  const clean = url?.trim();
  if (!clean) return false;
  try {
    const parsed = new URL(clean);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return false;
    }
  } catch {
    return false;
  }

  const anchor = document.createElement('a');
  anchor.href = clean;
  anchor.target = '_blank';
  anchor.rel = 'noopener noreferrer';
  anchor.style.display = 'none';
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  return true;
}
