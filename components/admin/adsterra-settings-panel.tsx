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
  Plus,
  Download,
  LayoutTemplate,
} from 'lucide-react';
import { AD_SETTINGS_UPDATED_EVENT } from '../ad-settings-provider';
import type { AdBannerConfig, AdSettings } from '@/lib/site-settings-store';

interface AdsterraSettingsPanelProps {
  token: string;
  onUnauthorized: () => void;
  onNotify: (msg: string, tone?: 'success' | 'error') => void;
}

interface BannerDraft {
  key: string;
  scriptHost: string;
  width: string;
  height: string;
}

function toBannerDraft(cfg?: AdBannerConfig | null): BannerDraft {
  return {
    key: cfg?.key ?? '',
    scriptHost: cfg?.scriptHost ?? '',
    width: cfg?.width ? String(cfg.width) : '728',
    height: cfg?.height ? String(cfg.height) : '90',
  };
}

function parseBannerDraft(draft: BannerDraft): AdBannerConfig | null {
  const key = draft.key.trim();
  const host = draft.scriptHost
    .trim()
    .replace(/^https?:\/\//i, '')
    .split('/')[0] ?? '';
  if (!key || !host) return null;
  const width = Math.max(120, Math.min(1200, Math.round(Number(draft.width) || 728)));
  const height = Math.max(50, Math.min(800, Math.round(Number(draft.height) || 90)));
  return { key, scriptHost: host, width, height };
}

function extractAdsterraSnippet(snippet: string): Partial<BannerDraft> | null {
  const keyMatch = /['"]key['"]\s*:\s*['"]([a-zA-Z0-9_-]{8,80})['"]/i.exec(snippet);
  const widthMatch = /['"]width['"]\s*:\s*(\d{2,4})/i.exec(snippet);
  const heightMatch = /['"]height['"]\s*:\s*(\d{2,4})/i.exec(snippet);
  const srcMatch = /src\s*=\s*['"](?:https?:)?\/\/([^/'"]+)\//i.exec(snippet);

  if (!keyMatch && !srcMatch) return null;
  return {
    key: keyMatch?.[1] ?? '',
    scriptHost: srcMatch?.[1] ?? '',
    width: widthMatch?.[1] ?? '728',
    height: heightMatch?.[1] ?? '90',
  };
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

  const [downloadLinks, setDownloadLinks] = useState<string[]>(['']);
  const [downloadAdsEnabled, setDownloadAdsEnabled] = useState(true);

  const [bannerTop, setBannerTop] = useState<BannerDraft>(() => toBannerDraft(null));
  const [bannerMid, setBannerMid] = useState<BannerDraft>(() => toBannerDraft(null));
  const [topSnippetPaste, setTopSnippetPaste] = useState('');
  const [midSnippetPaste, setMidSnippetPaste] = useState('');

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
          const dlList = data.settings.downloadDirectLinks ?? [];
          setDownloadLinks(dlList.length > 0 ? dlList : ['']);
          setDownloadAdsEnabled(data.settings.downloadAdsEnabled ?? true);
          setBannerTop(toBannerDraft(data.settings.adsterraBannerTop));
          setBannerMid(toBannerDraft(data.settings.adsterraBannerMid));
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

  async function persistSettings(overridePrimary?: string) {
    setSaving(true);
    try {
      const cleanedDownloadLinks = downloadLinks
        .map((u) => u.trim())
        .filter(Boolean);

      const res = await fetch('/api/admin/ads', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          adsterraDirectLink: (overridePrimary ?? directLink).trim(),
          adsterraEnabled: enabled,
          downloadDirectLinks: cleanedDownloadLinks,
          downloadAdsEnabled,
          adsterraBannerTop: parseBannerDraft(bannerTop),
          adsterraBannerMid: parseBannerDraft(bannerMid),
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
      setDownloadLinks(
        data.settings.downloadDirectLinks.length > 0
          ? data.settings.downloadDirectLinks
          : ['']
      );
      setDownloadAdsEnabled(data.settings.downloadAdsEnabled);
      setBannerTop(toBannerDraft(data.settings.adsterraBannerTop));
      setBannerMid(toBannerDraft(data.settings.adsterraBannerMid));
      setTableReady(true);

      window.dispatchEvent(
        new CustomEvent<AdSettings>(AD_SETTINGS_UPDATED_EVENT, {
          detail: data.settings,
        })
      );

      onNotify('Adsterra Direct Links & Download Ad settings saved.');
    } catch {
      onNotify('Network error while saving Adsterra settings.', 'error');
    } finally {
      setSaving(false);
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    void persistSettings();
  }

  function handleClearPrimary() {
    setDirectLink('');
    void persistSettings('');
  }

  function updateDownloadLink(index: number, value: string) {
    setDownloadLinks((prev) => prev.map((item, idx) => (idx === index ? value : item)));
  }

  function addDownloadLinkField() {
    if (downloadLinks.length >= 6) return;
    setDownloadLinks((prev) => [...prev, '']);
  }

  function removeDownloadLinkField(index: number) {
    setDownloadLinks((prev) => {
      const next = prev.filter((_, idx) => idx !== index);
      return next.length > 0 ? next : [''];
    });
  }

  function applySnippet(slot: 'top' | 'mid', raw: string) {
    if (slot === 'top') setTopSnippetPaste(raw);
    else setMidSnippetPaste(raw);

    const parsed = extractAdsterraSnippet(raw);
    if (!parsed) return;
    const setter = slot === 'top' ? setBannerTop : setBannerMid;
    setter((prev) => ({
      key: parsed.key || prev.key,
      scriptHost: parsed.scriptHost || prev.scriptHost,
      width: parsed.width || prev.width,
      height: parsed.height || prev.height,
    }));
  }

  return (
    <div className="max-w-[840px] space-y-5">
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

      {loading ? (
        <div className="bg-white border border-[#e5e5e5] rounded-[4px] py-12 text-center text-[13.5px] text-[#555]">
          <Loader2 className="w-5 h-5 animate-spin mx-auto mb-2 text-[#b87b07]" />
          Loading Adsterra settings...
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-5">
          {/* Card 1: Video Card Direct Link */}
          <div className="bg-white border border-[#e5e5e5] rounded-[4px] p-5 sm:p-6 space-y-4">
            <div className="flex items-start gap-3 pb-4 border-b border-[#ececec]">
              <div className="w-9 h-9 rounded-[4px] bg-[#fdf6e7] border border-[#ebd39d] text-[#b87b07] flex items-center justify-center shrink-0">
                <Megaphone className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-[16px] font-bold text-[#1a1a1a]">
                  Primary Adsterra Direct Link (Video Cards)
                </h2>
                <p className="text-[13px] text-[#555555] mt-0.5">
                  Applied to every video card across Home, Categories, Tags, Trending, Search, and Related Videos.
                </p>
              </div>
            </div>

            <div>
              <label
                htmlFor="adsterra-direct-link"
                className="block text-[13px] font-semibold text-[#262626] mb-1.5"
              >
                Primary Direct Link URL
              </label>
              <div className="flex items-center gap-2">
                <input
                  id="adsterra-direct-link"
                  type="url"
                  value={directLink}
                  onChange={(e) => setDirectLink(e.target.value)}
                  placeholder="https://www.highperformanceformat.com/..."
                  className="flex-1 h-[40px] px-3 text-[13.5px] font-mono bg-white border border-[#d6d6d6] rounded-[3px] focus:outline-none focus:border-[#b87b07]"
                />
                {directLink.trim() && (
                  <>
                    <a
                      href={directLink.trim()}
                      target="_blank"
                      rel="noopener noreferrer"
                      title="Test Direct Link"
                      className="h-[40px] px-3 inline-flex items-center gap-1 text-[12.5px] font-semibold bg-[#efefef] hover:bg-[#e2e2e2] text-[#262626] rounded-[3px]"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      Test
                    </a>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={handleClearPrimary}
                      title="Clear Primary Direct Link"
                      className="h-[40px] px-3 inline-flex items-center gap-1 text-[12.5px] font-semibold bg-[#fdf2f2] hover:bg-[#fae2e2] text-[#9b2c2c] border border-[#f5c2c2] rounded-[3px] cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </>
                )}
              </div>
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
          </div>

          {/* Card 2: 2-Page Video Download Flow Direct Links */}
          <div className="bg-white border border-[#e5e5e5] rounded-[4px] p-5 sm:p-6 space-y-4">
            <div className="flex items-start justify-between gap-3 pb-4 border-b border-[#ececec]">
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-[4px] bg-[#fdf6e7] border border-[#ebd39d] text-[#b87b07] flex items-center justify-center shrink-0">
                  <Download className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-[16px] font-bold text-[#1a1a1a]">
                    2-Page Download Flow Direct Links
                  </h2>
                  <p className="text-[13px] text-[#555555] mt-0.5">
                    Add multiple Adsterra Direct Links for the 2-page download flow (Download button → Page 1 → Page 2 → Unlock → Final Download). If left blank, the Primary Direct Link above is used automatically across all steps.
                  </p>
                </div>
              </div>
            </div>

            <label className="inline-flex items-center gap-2 text-[13px] font-medium text-[#262626] cursor-pointer">
              <input
                type="checkbox"
                checked={downloadAdsEnabled}
                onChange={(e) => setDownloadAdsEnabled(e.target.checked)}
                className="accent-[#b87b07] w-4 h-4"
              />
              Enable Direct Link triggers across Download Page 1 &amp; Page 2
            </label>

            <div className="space-y-2.5">
              {downloadLinks.map((urlVal, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <span className="w-16 shrink-0 text-[12px] font-semibold text-[#555]">
                    Link #{idx + 1}
                  </span>
                  <input
                    type="url"
                    value={urlVal}
                    onChange={(e) => updateDownloadLink(idx, e.target.value)}
                    placeholder="https://www.highperformanceformat.com/..."
                    className="flex-1 h-[38px] px-3 text-[13px] font-mono bg-white border border-[#d6d6d6] rounded-[3px] focus:outline-none focus:border-[#b87b07]"
                  />
                  <button
                    type="button"
                    onClick={() => removeDownloadLinkField(idx)}
                    aria-label={`Remove Direct Link ${idx + 1}`}
                    className="h-[38px] px-2.5 bg-[#f5f5f5] hover:bg-[#fae2e2] text-[#666] hover:text-[#9b2c2c] rounded-[3px] cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>

            {downloadLinks.length < 6 && (
              <button
                type="button"
                onClick={addDownloadLinkField}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-[12.5px] font-semibold bg-[#efefef] hover:bg-[#e2e2e2] text-[#262626] rounded-[3px] cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Another Direct Link ({downloadLinks.length}/6)
              </button>
            )}

            <div className="px-4 py-3 bg-[#f7f7f7] border border-[#e6e6e6] rounded-[3px] flex items-start gap-2.5 text-[12.5px] text-[#444]">
              <Info className="w-4 h-4 text-[#b87b07] shrink-0 mt-0.5" />
              <p>
                <strong>2-Page Download Click Flow:</strong> Clicking <em>Download</em> on the video page opens Link #1 &amp; loads Download Page 1 → clicking <em>Continue to Step 2</em> opens Link #2 &amp; loads Page 2 → clicking <em>Unlock Download Link</em> opens Link #3 → clicking <em>Download Video Now</em> opens Link #4 along with the DoodStream/MP4 file link.
              </p>
            </div>
          </div>

          {/* Card 3: Optional Adsterra Banner Ad Units */}
          <div className="bg-white border border-[#e5e5e5] rounded-[4px] p-5 sm:p-6 space-y-5">
            <div className="flex items-start gap-3 pb-4 border-b border-[#ececec]">
              <div className="w-9 h-9 rounded-[4px] bg-[#fdf6e7] border border-[#ebd39d] text-[#b87b07] flex items-center justify-center shrink-0">
                <LayoutTemplate className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-[16px] font-bold text-[#1a1a1a]">
                  Adsterra Banner Ads (Optional)
                </h2>
                <p className="text-[13px] text-[#555555] mt-0.5">
                  Shown on Download Page 1 and Download Page 2. Paste your Adsterra banner <code className="font-mono text-[11.5px]">&lt;script&gt;</code> code to auto-fill, or enter Key &amp; Host manually.
                </p>
              </div>
            </div>

            {/* Top Banner */}
            <div className="p-4 bg-[#fafafa] border border-[#e8e8e8] rounded-[4px] space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-[13.5px] font-bold text-[#1a1a1a]">
                  Top Banner Slot (e.g. 728x90)
                </h3>
                {(bannerTop.key || bannerTop.scriptHost) && (
                  <button
                    type="button"
                    onClick={() => {
                      setBannerTop(toBannerDraft(null));
                      setTopSnippetPaste('');
                    }}
                    className="text-[12px] font-semibold text-[#9b2c2c] hover:underline cursor-pointer"
                  >
                    Clear slot
                  </button>
                )}
              </div>

              <textarea
                rows={2}
                value={topSnippetPaste}
                onChange={(e) => applySnippet('top', e.target.value)}
                placeholder="Paste Adsterra Top Banner <script> snippet here to auto-fill fields below..."
                className="w-full p-2.5 text-[12px] font-mono bg-white border border-[#d6d6d6] rounded-[3px] focus:outline-none focus:border-[#b87b07]"
              />

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
                <input
                  type="text"
                  value={bannerTop.key}
                  onChange={(e) => setBannerTop((p) => ({ ...p, key: e.target.value }))}
                  placeholder="Banner Key"
                  className="h-[36px] px-2.5 text-[12.5px] font-mono bg-white border border-[#d6d6d6] rounded-[3px]"
                />
                <input
                  type="text"
                  value={bannerTop.scriptHost}
                  onChange={(e) => setBannerTop((p) => ({ ...p, scriptHost: e.target.value }))}
                  placeholder="www.topcreativeformat.com"
                  className="h-[36px] px-2.5 text-[12.5px] font-mono bg-white border border-[#d6d6d6] rounded-[3px]"
                />
                <input
                  type="number"
                  min={120}
                  max={1200}
                  value={bannerTop.width}
                  onChange={(e) => setBannerTop((p) => ({ ...p, width: e.target.value }))}
                  placeholder="Width (728)"
                  className="h-[36px] px-2.5 text-[12.5px] bg-white border border-[#d6d6d6] rounded-[3px] tabular-nums"
                />
                <input
                  type="number"
                  min={50}
                  max={800}
                  value={bannerTop.height}
                  onChange={(e) => setBannerTop((p) => ({ ...p, height: e.target.value }))}
                  placeholder="Height (90)"
                  className="h-[36px] px-2.5 text-[12.5px] bg-white border border-[#d6d6d6] rounded-[3px] tabular-nums"
                />
              </div>
            </div>

            {/* Mid Banner */}
            <div className="p-4 bg-[#fafafa] border border-[#e8e8e8] rounded-[4px] space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-[13.5px] font-bold text-[#1a1a1a]">
                  Middle / Bottom Banner Slot (e.g. 300x250 or 728x90)
                </h3>
                {(bannerMid.key || bannerMid.scriptHost) && (
                  <button
                    type="button"
                    onClick={() => {
                      setBannerMid(toBannerDraft(null));
                      setMidSnippetPaste('');
                    }}
                    className="text-[12px] font-semibold text-[#9b2c2c] hover:underline cursor-pointer"
                  >
                    Clear slot
                  </button>
                )}
              </div>

              <textarea
                rows={2}
                value={midSnippetPaste}
                onChange={(e) => applySnippet('mid', e.target.value)}
                placeholder="Paste Adsterra Mid/Bottom Banner <script> snippet here to auto-fill fields below..."
                className="w-full p-2.5 text-[12px] font-mono bg-white border border-[#d6d6d6] rounded-[3px] focus:outline-none focus:border-[#b87b07]"
              />

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
                <input
                  type="text"
                  value={bannerMid.key}
                  onChange={(e) => setBannerMid((p) => ({ ...p, key: e.target.value }))}
                  placeholder="Banner Key"
                  className="h-[36px] px-2.5 text-[12.5px] font-mono bg-white border border-[#d6d6d6] rounded-[3px]"
                />
                <input
                  type="text"
                  value={bannerMid.scriptHost}
                  onChange={(e) => setBannerMid((p) => ({ ...p, scriptHost: e.target.value }))}
                  placeholder="www.topcreativeformat.com"
                  className="h-[36px] px-2.5 text-[12.5px] font-mono bg-white border border-[#d6d6d6] rounded-[3px]"
                />
                <input
                  type="number"
                  min={120}
                  max={1200}
                  value={bannerMid.width}
                  onChange={(e) => setBannerMid((p) => ({ ...p, width: e.target.value }))}
                  placeholder="Width (300)"
                  className="h-[36px] px-2.5 text-[12.5px] bg-white border border-[#d6d6d6] rounded-[3px] tabular-nums"
                />
                <input
                  type="number"
                  min={50}
                  max={800}
                  value={bannerMid.height}
                  onChange={(e) => setBannerMid((p) => ({ ...p, height: e.target.value }))}
                  placeholder="Height (250)"
                  className="h-[36px] px-2.5 text-[12.5px] bg-white border border-[#d6d6d6] rounded-[3px] tabular-nums"
                />
              </div>
            </div>

            <div className="flex justify-end pt-2 border-t border-[#efefef]">
              <button
                type="submit"
                disabled={saving}
                className="h-[40px] px-6 inline-flex items-center gap-1.5 text-[13.5px] font-semibold bg-[#b87b07] hover:bg-[#966305] disabled:opacity-60 text-white rounded-[3px] transition-colors cursor-pointer"
              >
                {saving ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Saving...
                  </>
                ) : (
                  <>
                    <Save className="w-4 h-4" />
                    Save All Ad Settings
                  </>
                )}
              </button>
            </div>
          </div>
        </form>
      )}
    </div>
  );
}
