'use client';

import React, { useEffect, useState } from 'react';
import {
  Megaphone,
  Save,
  Loader2,
  ExternalLink,
  Trash2,
  AlertTriangle,
  Info,
} from 'lucide-react';
import { AD_SETTINGS_UPDATED_EVENT } from '../ad-settings-provider';
import type { AdSettings } from '@/lib/site-settings-store';

interface AdsterraSettingsPanelProps {
  token: string;
  onUnauthorized: () => void;
  onNotify: (msg: string, tone?: 'success' | 'error') => void;
}

export function AdsterraSettingsPanel({
  token,
  onUnauthorized,
  onNotify,
}: AdsterraSettingsPanelProps) {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [tableReady, setTableReady] = useState(true);
  const [directLink, setDirectLink] = useState('');
  const [enabled, setEnabled] = useState(true);

  useEffect(() => {
    let active = true;
    fetch('/api/admin/ads', {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then(async (res) => {
        if (!active) return;
        if (res.status === 401 || res.status === 403) {
          onUnauthorized();
          return;
        }
        const data = (await res.json().catch(() => ({}))) as {
          settings?: AdSettings;
          tableReady?: boolean;
          error?: string;
        };
        if (!res.ok) {
          onNotify(data.error ?? 'Failed to load Adsterra settings.', 'error');
          return;
        }
        if (data.settings) {
          setDirectLink(data.settings.adsterraDirectLink ?? '');
          setEnabled(data.settings.adsterraEnabled ?? true);
        }
        if (typeof data.tableReady === 'boolean') {
          setTableReady(data.tableReady);
        }
      })
      .catch(() => {
        if (active) {
          onNotify('Network error while loading Adsterra settings.', 'error');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [token, onUnauthorized, onNotify]);

  async function persistSettings(nextLink: string, nextEnabled: boolean) {
    setSaving(true);
    try {
      const res = await fetch('/api/admin/ads', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          adsterraDirectLink: nextLink.trim(),
          adsterraEnabled: nextEnabled,
        }),
      });

      if (res.status === 401 || res.status === 403) {
        onUnauthorized();
        return;
      }

      const data = (await res.json().catch(() => ({}))) as {
        settings?: AdSettings;
        error?: string;
      };

      if (!res.ok || !data.settings) {
        onNotify(data.error ?? 'Failed to save Adsterra settings.', 'error');
        return;
      }

      setDirectLink(data.settings.adsterraDirectLink);
      setEnabled(data.settings.adsterraEnabled);
      setTableReady(true);

      window.dispatchEvent(
        new CustomEvent<AdSettings>(AD_SETTINGS_UPDATED_EVENT, {
          detail: data.settings,
        })
      );

      onNotify(
        data.settings.adsterraDirectLink
          ? 'Adsterra Direct Link saved and active across all video cards.'
          : 'Adsterra Direct Link cleared.'
      );
    } catch {
      onNotify('Network error while saving Adsterra settings.', 'error');
    } finally {
      setSaving(false);
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    void persistSettings(directLink, enabled);
  }

  function handleClear() {
    setDirectLink('');
    void persistSettings('', enabled);
  }

  return (
    <div className="max-w-[780px] space-y-5">
      {!tableReady && (
        <div className="px-4 py-3 text-[13px] bg-[#fff8eb] border border-[#f0cf8e] text-[#8a5d05] rounded-[4px] flex items-start gap-2.5">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold">Supabase update needed</p>
            <p className="mt-0.5">
              Run the latest <code className="font-mono text-[11.5px]">schema.sql</code> in Supabase SQL Editor (available in the <strong>Supabase &amp; SQL</strong> tab) so Adsterra settings are stored in <code className="font-mono text-[11.5px]">public.site_settings</code>.
            </p>
          </div>
        </div>
      )}

      <div className="bg-white border border-[#e5e5e5] rounded-[4px] p-5 sm:p-6">
        <div className="flex items-start gap-3 pb-4 mb-5 border-b border-[#ececec]">
          <div className="w-9 h-9 rounded-[4px] bg-[#fdf6e7] border border-[#ebd39d] text-[#b87b07] flex items-center justify-center shrink-0">
            <Megaphone className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-[16px] font-bold text-[#1a1a1a]">
              Adsterra Direct Link Settings
            </h2>
            <p className="text-[13px] text-[#555555] mt-0.5">
              Add one Adsterra Direct Link URL here to apply automatically to every video card across Home, Categories, Tags, Trending, Search, and Related Videos.
            </p>
          </div>
        </div>

        {loading ? (
          <div className="py-10 text-center text-[13.5px] text-[#555]">
            <Loader2 className="w-5 h-5 animate-spin mx-auto mb-2 text-[#b87b07]" />
            Loading Adsterra settings...
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="adsterra-direct-link"
                className="block text-[13px] font-semibold text-[#262626] mb-1.5"
              >
                Adsterra Direct Link URL
              </label>
              <input
                id="adsterra-direct-link"
                type="url"
                value={directLink}
                onChange={(e) => setDirectLink(e.target.value)}
                placeholder="https://www.highperformanceformat.com/..."
                className="w-full h-[40px] px-3 text-[13.5px] font-mono bg-white border border-[#d6d6d6] rounded-[3px] focus:outline-none focus:border-[#b87b07]"
              />
              <p className="mt-1 text-[12px] text-[#666666]">
                Paste the full <code className="font-mono text-[11px]">https://</code> Direct Link URL generated in your Adsterra dashboard.
              </p>
            </div>

            <label className="inline-flex items-center gap-2 text-[13px] font-medium text-[#262626] cursor-pointer">
              <input
                type="checkbox"
                checked={enabled}
                onChange={(e) => setEnabled(e.target.checked)}
                className="accent-[#b87b07] w-4 h-4"
              />
              Enable Direct Link on all video cards
            </label>

            <div className="px-4 py-3 bg-[#f7f7f7] border border-[#e6e6e6] rounded-[3px] flex items-start gap-2.5 text-[12.5px] text-[#444]">
              <Info className="w-4 h-4 text-[#b87b07] shrink-0 mt-0.5" />
              <p>
                <strong>How it behaves for visitors:</strong> When a visitor clicks any video card, the video watch page opens first in their current tab and the Adsterra Direct Link opens in a new tab.
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#efefef]">
              <div className="flex items-center gap-2">
                {directLink.trim() && (
                  <>
                    <a
                      href={directLink.trim()}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="h-[38px] px-3.5 inline-flex items-center gap-1.5 text-[12.5px] font-semibold bg-[#efefef] hover:bg-[#e2e2e2] text-[#262626] rounded-[3px] transition-colors"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      Test Link
                    </a>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={handleClear}
                      className="h-[38px] px-3.5 inline-flex items-center gap-1.5 text-[12.5px] font-semibold bg-[#fdf2f2] hover:bg-[#fae2e2] text-[#9b2c2c] border border-[#f5c2c2] rounded-[3px] transition-colors cursor-pointer disabled:opacity-60"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Clear
                    </button>
                  </>
                )}
              </div>

              <button
                type="submit"
                disabled={saving}
                className="h-[38px] px-5 inline-flex items-center gap-1.5 text-[13.5px] font-semibold bg-[#b87b07] hover:bg-[#966305] disabled:opacity-60 text-white rounded-[3px] transition-colors cursor-pointer"
              >
                {saving ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Saving...
                  </>
                ) : (
                  <>
                    <Save className="w-4 h-4" />
                    Save Direct Link
                  </>
                )}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
