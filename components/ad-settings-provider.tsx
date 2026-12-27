'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';
import { DEFAULT_AD_SETTINGS, type AdSettings } from '@/lib/site-settings-store';

const AdSettingsContext = createContext<AdSettings>(DEFAULT_AD_SETTINGS);

export const AD_SETTINGS_UPDATED_EVENT = 'vidnest-ad-settings-updated';

interface AdSettingsProviderProps {
  initialSettings?: AdSettings;
  children: React.ReactNode;
}

function coerceSettings(data: Partial<AdSettings> | undefined): AdSettings {
  return {
    adsterraDirectLink:
      typeof data?.adsterraDirectLink === 'string'
        ? data.adsterraDirectLink
        : '',
    adsterraEnabled:
      typeof data?.adsterraEnabled === 'boolean' ? data.adsterraEnabled : true,
    downloadDirectLinks: Array.isArray(data?.downloadDirectLinks)
      ? data.downloadDirectLinks.filter((u): u is string => typeof u === 'string' && Boolean(u.trim()))
      : [],
    downloadAdsEnabled:
      typeof data?.downloadAdsEnabled === 'boolean'
        ? data.downloadAdsEnabled
        : true,
    adsterraBannerTop: data?.adsterraBannerTop ?? null,
    adsterraBannerMid: data?.adsterraBannerMid ?? null,
  };
}

export function AdSettingsProvider({
  initialSettings = DEFAULT_AD_SETTINGS,
  children,
}: AdSettingsProviderProps) {
  const [settings, setSettings] = useState<AdSettings>(() =>
    coerceSettings(initialSettings)
  );

  useEffect(() => {
    let active = true;

    function refreshFromServer() {
      fetch('/api/settings/ads', { cache: 'no-store' })
        .then(async (res) => {
          if (!res.ok || !active) return;
          const data = (await res.json()) as Partial<AdSettings>;
          if (!active) return;
          setSettings(coerceSettings(data));
        })
        .catch(() => {
          // Keep current settings if network request fails
        });
    }

    refreshFromServer();

    function handleCustomUpdate(event: Event) {
      const custom = event as CustomEvent<AdSettings>;
      if (custom.detail && typeof custom.detail.adsterraDirectLink === 'string') {
        setSettings(coerceSettings(custom.detail));
      } else {
        refreshFromServer();
      }
    }

    window.addEventListener(AD_SETTINGS_UPDATED_EVENT, handleCustomUpdate);
    return () => {
      active = false;
      window.removeEventListener(AD_SETTINGS_UPDATED_EVENT, handleCustomUpdate);
    };
  }, []);

  return (
    <AdSettingsContext.Provider value={settings}>
      {children}
    </AdSettingsContext.Provider>
  );
}

export function useAdSettings(): AdSettings {
  return useContext(AdSettingsContext);
}
