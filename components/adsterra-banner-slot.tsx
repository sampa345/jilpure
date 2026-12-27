'use client';

import React, { useEffect, useRef } from 'react';
import { ExternalLink, ShieldCheck, Sparkles, Zap } from 'lucide-react';
import { openAdDirectLink, pickDownloadDirectLink } from '@/lib/ad-trigger';
import type { AdBannerConfig } from '@/lib/site-settings-store';
import { useAdSettings } from './ad-settings-provider';

interface AdsterraBannerSlotProps {
  slot: 'top' | 'mid';
  slotOffset?: number;
}

function SafeAdsterraIframe({ config }: { config: AdBannerConfig }) {
  const hostRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = hostRef.current;
    if (!container) return;
    container.replaceChildren();

    const iframe = document.createElement('iframe');
    iframe.width = String(config.width);
    iframe.height = String(config.height);
    iframe.title = 'Sponsored Ad';
    iframe.style.border = '0';
    iframe.style.overflow = 'hidden';
    iframe.style.maxWidth = '100%';
    iframe.setAttribute('scrolling', 'no');
    container.appendChild(iframe);

    const doc = iframe.contentDocument;
    if (!doc) return;

    doc.open();
    doc.close();
    doc.body.style.margin = '0';
    doc.body.style.display = 'flex';
    doc.body.style.justifyContent = 'center';
    doc.body.style.alignItems = 'center';
    doc.body.style.background = 'transparent';

    const optsScript = doc.createElement('script');
    optsScript.type = 'text/javascript';
    optsScript.textContent = `window.atOptions = ${JSON.stringify({
      key: config.key,
      format: 'iframe',
      height: config.height,
      width: config.width,
      params: {},
    })};`;

    const invokeScript = doc.createElement('script');
    invokeScript.type = 'text/javascript';
    invokeScript.async = true;
    invokeScript.src = `https://${config.scriptHost}/${encodeURIComponent(
      config.key
    )}/invoke.js`;

    doc.body.appendChild(optsScript);
    doc.body.appendChild(invokeScript);

    return () => {
      container.replaceChildren();
    };
  }, [config.key, config.scriptHost, config.width, config.height]);

  return (
    <div className="w-full flex flex-col items-center">
      <span className="text-[10.5px] uppercase tracking-wider text-[#888888] mb-1">
        Advertisement
      </span>
      <div
        ref={hostRef}
        className="max-w-full overflow-x-auto flex justify-center bg-[#fafafa] border border-[#eaeaea] rounded-[4px] p-2"
      />
    </div>
  );
}

const SPONSOR_CARDS = [
  {
    title: 'High-Speed Cloud Server',
    subtitle: 'Turbo HD streaming & instant download access',
    cta: 'Open Fast Server',
    icon: Zap,
  },
  {
    title: 'Mobile HD Mirror',
    subtitle: 'Optimized MP4 format for Android & iOS playback',
    cta: 'Open Mobile Mirror',
    icon: Sparkles,
  },
  {
    title: 'Verified Direct Host',
    subtitle: 'Ad-supported free bandwidth sponsor link',
    cta: 'Continue via Sponsor',
    icon: ShieldCheck,
  },
] as const;

export function AdsterraBannerSlot({
  slot,
  slotOffset = 0,
}: AdsterraBannerSlotProps) {
  const settings = useAdSettings();
  const bannerConfig =
    slot === 'top' ? settings.adsterraBannerTop : settings.adsterraBannerMid;
  const fallbackDirectLink = pickDownloadDirectLink(settings, slotOffset);

  if (!bannerConfig && !fallbackDirectLink) {
    return null;
  }

  return (
    <div className="my-5 space-y-3">
      {bannerConfig && <SafeAdsterraIframe config={bannerConfig} />}

      {fallbackDirectLink && (
        <div className="bg-[#f9f9f9] border border-[#e5e5e5] rounded-[4px] p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="min-w-0">
            <span className="inline-block text-[10px] font-bold uppercase tracking-wider text-[#8a5d05] bg-[#fdf6e7] border border-[#ebd39d] px-1.5 py-0.5 rounded-[2px] mb-1">
              Sponsored Link
            </span>
            <p className="text-[13.5px] font-bold text-[#1a1a1a]">
              {slot === 'top'
                ? 'Fast HD Server Boost — Support free downloads'
                : 'Cloud Backup Mirror — Recommended high-speed link'}
            </p>
            <p className="text-[12px] text-[#666666]">
              Click to open our sponsor partner in a new tab while keeping your download ready.
            </p>
          </div>
          <button
            type="button"
            onClick={() => openAdDirectLink(fallbackDirectLink)}
            className="h-[38px] px-4 inline-flex items-center justify-center gap-1.5 text-[12.5px] font-semibold bg-[#b87b07] hover:bg-[#966305] text-white rounded-[3px] transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            Visit Sponsor
          </button>
        </div>
      )}
    </div>
  );
}

export function AdsterraSponsorCardsGrid({
  startSlot = 0,
}: {
  startSlot?: number;
}) {
  const settings = useAdSettings();
  const hasAnyLink = Boolean(pickDownloadDirectLink(settings, startSlot));
  if (!hasAnyLink) return null;

  return (
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 my-5">
      {SPONSOR_CARDS.map((card, idx) => {
        const Icon = card.icon;
        const link = pickDownloadDirectLink(settings, startSlot + idx);
        if (!link) return null;

        return (
          <button
            key={card.title}
            type="button"
            onClick={() => openAdDirectLink(link)}
            className="text-left bg-white hover:bg-[#fdf8ed] border border-[#e3e3e3] hover:border-[#b87b07] rounded-[4px] p-4 transition-colors cursor-pointer group flex flex-col justify-between gap-3"
          >
            <div>
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <span className="inline-flex items-center gap-1 text-[10.5px] font-bold uppercase tracking-wide text-[#8a5d05]">
                  <Icon className="w-3.5 h-3.5 text-[#b87b07]" />
                  Sponsored
                </span>
                <ExternalLink className="w-3.5 h-3.5 text-[#999] group-hover:text-[#b87b07]" />
              </div>
              <p className="text-[13.5px] font-bold text-[#1a1a1a] group-hover:text-[#b87b07]">
                {card.title}
              </p>
              <p className="text-[12px] text-[#666666] mt-0.5 leading-snug">
                {card.subtitle}
              </p>
            </div>
            <span className="inline-flex items-center gap-1 text-[12px] font-semibold text-[#b87b07]">
              {card.cta} &rsaquo;
            </span>
          </button>
        );
      })}
    </div>
  );
}
