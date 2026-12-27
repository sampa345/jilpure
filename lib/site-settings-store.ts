import {
  formatSupabaseErrorMessage,
  getSupabaseAdmin,
  isMissingTableError,
  isSupabaseConfigured,
} from './supabase-admin.ts';

export interface AdBannerConfig {
  key: string;
  scriptHost: string;
  width: number;
  height: number;
}

export interface AdSettings {
  adsterraDirectLink: string;
  adsterraEnabled: boolean;
  downloadDirectLinks: string[];
  downloadAdsEnabled: boolean;
  adsterraBannerTop: AdBannerConfig | null;
  adsterraBannerMid: AdBannerConfig | null;
}

export const DEFAULT_AD_SETTINGS: AdSettings = {
  adsterraDirectLink: '',
  adsterraEnabled: true,
  downloadDirectLinks: [],
  downloadAdsEnabled: true,
  adsterraBannerTop: null,
  adsterraBannerMid: null,
};

const ADS_SETTINGS_KEY = 'ads';
const MAX_DOWNLOAD_DIRECT_LINKS = 6;
const BANNER_KEY_RE = /^[a-zA-Z0-9_-]{8,80}$/;

const globalSettingsStore = globalThis as typeof globalThis & {
  __vidnestAdSettings?: AdSettings;
};

export function sanitizeAdDirectLink(raw: string | null | undefined): string {
  const trimmed = (raw ?? '').trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return '';
    }
    if (parsed.username || parsed.password) {
      return '';
    }
    return parsed.toString().slice(0, 1000);
  } catch {
    return '';
  }
}

export function isValidAdDirectLinkInput(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return true;
  return Boolean(sanitizeAdDirectLink(trimmed));
}

export function sanitizeAdDirectLinksList(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const cleaned: string[] = [];

  for (const item of raw) {
    if (typeof item !== 'string') continue;
    const valid = sanitizeAdDirectLink(item);
    if (!valid || seen.has(valid)) continue;
    seen.add(valid);
    cleaned.push(valid);
    if (cleaned.length >= MAX_DOWNLOAD_DIRECT_LINKS) break;
  }

  return cleaned;
}

export function sanitizeBannerScriptHost(raw: string | null | undefined): string {
  const trimmed = (raw ?? '').trim();
  if (!trimmed) return '';
  try {
    const candidate = /^https?:\/\//i.test(trimmed)
      ? trimmed
      : `https://${trimmed}`;
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return '';
    }
    if (!parsed.hostname || parsed.username || parsed.password) {
      return '';
    }
    return parsed.hostname.toLowerCase().slice(0, 160);
  } catch {
    return '';
  }
}

export function sanitizeBannerConfig(raw: unknown): AdBannerConfig | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const key = typeof obj.key === 'string' ? obj.key.trim() : '';
  const scriptHost = sanitizeBannerScriptHost(
    typeof obj.scriptHost === 'string' ? obj.scriptHost : ''
  );
  if (!key || !BANNER_KEY_RE.test(key) || !scriptHost) {
    return null;
  }
  const widthRaw = Number(obj.width ?? 728);
  const heightRaw = Number(obj.height ?? 90);
  const width = Number.isFinite(widthRaw)
    ? Math.max(120, Math.min(1200, Math.round(widthRaw)))
    : 728;
  const height = Number.isFinite(heightRaw)
    ? Math.max(50, Math.min(800, Math.round(heightRaw)))
    : 90;

  return { key, scriptHost, width, height };
}

function normalizeAdSettings(raw: unknown): AdSettings {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_AD_SETTINGS };
  }
  const obj = raw as Record<string, unknown>;
  return {
    adsterraDirectLink: sanitizeAdDirectLink(
      typeof obj.adsterraDirectLink === 'string' ? obj.adsterraDirectLink : ''
    ),
    adsterraEnabled:
      typeof obj.adsterraEnabled === 'boolean' ? obj.adsterraEnabled : true,
    downloadDirectLinks: sanitizeAdDirectLinksList(obj.downloadDirectLinks),
    downloadAdsEnabled:
      typeof obj.downloadAdsEnabled === 'boolean' ? obj.downloadAdsEnabled : true,
    adsterraBannerTop: sanitizeBannerConfig(obj.adsterraBannerTop),
    adsterraBannerMid: sanitizeBannerConfig(obj.adsterraBannerMid),
  };
}

function getLocalAdSettings(): AdSettings {
  if (!globalSettingsStore.__vidnestAdSettings) {
    globalSettingsStore.__vidnestAdSettings = { ...DEFAULT_AD_SETTINGS };
  }
  return globalSettingsStore.__vidnestAdSettings;
}

export async function getAdSettings(): Promise<{
  settings: AdSettings;
  tableReady: boolean;
}> {
  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return {
      settings: getLocalAdSettings(),
      tableReady: true,
    };
  }

  try {
    const { data, error } = await supabase
      .from('site_settings')
      .select('value')
      .eq('key', ADS_SETTINGS_KEY)
      .maybeSingle();

    if (error) {
      if (isMissingTableError(error)) {
        return {
          settings: { ...DEFAULT_AD_SETTINGS },
          tableReady: false,
        };
      }
      return {
        settings: { ...DEFAULT_AD_SETTINGS },
        tableReady: false,
      };
    }

    return {
      settings: normalizeAdSettings(data?.value),
      tableReady: true,
    };
  } catch {
    return {
      settings: { ...DEFAULT_AD_SETTINGS },
      tableReady: false,
    };
  }
}

export async function saveAdSettings(input: Partial<AdSettings>): Promise<AdSettings> {
  const cleanLink = sanitizeAdDirectLink(input.adsterraDirectLink ?? '');
  if ((input.adsterraDirectLink ?? '').trim() && !cleanLink) {
    throw new Error('Please enter a valid https:// or http:// Adsterra Direct Link URL.');
  }

  const downloadDirectLinks = sanitizeAdDirectLinksList(input.downloadDirectLinks);

  const nextSettings: AdSettings = {
    adsterraDirectLink: cleanLink,
    adsterraEnabled:
      typeof input.adsterraEnabled === 'boolean' ? input.adsterraEnabled : true,
    downloadDirectLinks,
    downloadAdsEnabled:
      typeof input.downloadAdsEnabled === 'boolean' ? input.downloadAdsEnabled : true,
    adsterraBannerTop: sanitizeBannerConfig(input.adsterraBannerTop),
    adsterraBannerMid: sanitizeBannerConfig(input.adsterraBannerMid),
  };

  const supabase = getSupabaseAdmin();
  if (supabase) {
    const { error } = await supabase
      .from('site_settings')
      .upsert(
        {
          key: ADS_SETTINGS_KEY,
          value: nextSettings,
        },
        { onConflict: 'key' }
      );

    if (error) {
      if (isMissingTableError(error)) {
        throw new Error(
          'The "site_settings" table is missing in Supabase. Copy and run the latest schema.sql in Supabase Dashboard → SQL Editor.'
        );
      }
      throw new Error(
        formatSupabaseErrorMessage(error, 'Failed to save Adsterra settings in Supabase.'),
        { cause: error }
      );
    }

    return nextSettings;
  }

  if (!isSupabaseConfigured()) {
    globalSettingsStore.__vidnestAdSettings = nextSettings;
    return nextSettings;
  }

  throw new Error('Supabase client is unavailable.');
}
