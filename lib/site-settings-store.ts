import {
  formatSupabaseErrorMessage,
  getSupabaseAdmin,
  isMissingTableError,
  isSupabaseConfigured,
} from './supabase-admin.ts';

export interface AdSettings {
  adsterraDirectLink: string;
  adsterraEnabled: boolean;
}

export const DEFAULT_AD_SETTINGS: AdSettings = {
  adsterraDirectLink: '',
  adsterraEnabled: true,
};

const ADS_SETTINGS_KEY = 'ads';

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

  const nextSettings: AdSettings = {
    adsterraDirectLink: cleanLink,
    adsterraEnabled:
      typeof input.adsterraEnabled === 'boolean' ? input.adsterraEnabled : true,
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
