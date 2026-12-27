'use client';

import React, { useEffect } from 'react';
import Link from 'next/link';
import { AlertTriangle, Home, RefreshCw } from 'lucide-react';

interface ErrorPageProps {
  error: Error & { digest?: string };
  reset: () => void;
}

const RELOAD_KEY = 'vidnest_chunk_reload_at';

function isChunkError(error: Error | undefined): boolean {
  const msg = `${error?.name ?? ''} ${error?.message ?? ''}`.toLowerCase();
  return (
    msg.includes('chunkloaderror') ||
    msg.includes('loading chunk') ||
    msg.includes('loading css chunk') ||
    msg.includes('failed to fetch dynamically imported module') ||
    msg.includes('importing a module script failed')
  );
}

export default function ErrorPage({ error, reset }: ErrorPageProps) {
  useEffect(() => {
    if (!isChunkError(error)) return;
    try {
      const now = Date.now();
      const last = Number(window.sessionStorage.getItem(RELOAD_KEY) || '0');
      if (!last || now - last > 30_000) {
        window.sessionStorage.setItem(RELOAD_KEY, String(now));
        window.location.reload();
      }
    } catch {
      // Ignore sessionStorage restrictions
    }
  }, [error]);

  return (
    <div className="max-w-[640px] mx-auto px-4 py-16 text-center">
      <div className="bg-[#f7f7f7] border border-[#e5e5e5] rounded-[4px] p-8">
        <div className="w-12 h-12 rounded-full bg-[#fdf6e7] border border-[#e5c989] text-[#b87b07] flex items-center justify-center mx-auto mb-4">
          <AlertTriangle className="w-6 h-6" />
        </div>
        <h1 className="text-[20px] font-bold text-[#1a1a1a] mb-2">
          Something went wrong while loading this page
        </h1>
        <p className="text-[13.5px] text-[#555555] leading-relaxed mb-6">
          A temporary script or network error occurred. Reloading the page usually resolves this right away.
        </p>

        <div className="flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-[13.5px] font-semibold bg-[#b87b07] hover:bg-[#966305] text-white rounded-[3px] transition-colors cursor-pointer"
          >
            <RefreshCw className="w-4 h-4" />
            Reload page
          </button>
          <button
            type="button"
            onClick={() => reset()}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-[13.5px] font-medium bg-white border border-[#d6d6d6] hover:border-[#b87b07] text-[#333333] rounded-[3px] transition-colors cursor-pointer"
          >
            Try again
          </button>
          <Link
            href="/"
            className="inline-flex items-center gap-2 px-4 py-2.5 text-[13.5px] font-medium bg-white border border-[#d6d6d6] hover:border-[#b87b07] text-[#333333] rounded-[3px] transition-colors"
          >
            <Home className="w-4 h-4" />
            Home
          </Link>
        </div>
      </div>
    </div>
  );
}
