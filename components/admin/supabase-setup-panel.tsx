'use client';

import React, { useState } from 'react';
import { Copy, Check, Database, ShieldCheck } from 'lucide-react';

interface SupabaseSetupPanelProps {
  schemaSql: string;
  backend: 'supabase' | 'local';
}

const ENV_VARS = [
  {
    name: 'NEXT_PUBLIC_SUPABASE_URL',
    note: 'Your Supabase Project URL (Settings -> API)',
  },
  {
    name: 'NEXT_PUBLIC_SUPABASE_ANON_KEY',
    note: 'Your Supabase public anon key for client reads',
  },
  {
    name: 'SUPABASE_SERVICE_ROLE_KEY',
    note: 'Server-only service role key for admin uploads and mutations',
  },
  {
    name: 'ADMIN_PASSCODE',
    note: 'Admin panel passcode used to sign in on the server',
  },
  {
    name: 'SESSION_SECRET',
    note: 'Random 32+ character secret used to sign admin session tokens',
  },
];

export function SupabaseSetupPanel({
  schemaSql,
  backend,
}: SupabaseSetupPanelProps) {
  const [copied, setCopied] = useState(false);

  async function copySql() {
    try {
      await navigator.clipboard.writeText(schemaSql);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className="space-y-6 max-w-[960px]">
      <div className="bg-white border border-[#e5e5e5] rounded-[4px] p-5">
        <div className="flex items-start gap-3">
          <Database className="w-5 h-5 text-[#b87b07] shrink-0 mt-0.5" />
          <div>
            <h3 className="text-[15px] font-bold text-[#1a1a1a]">
              {backend === 'supabase'
                ? 'Supabase Backend Connected'
                : 'Preview Storage Active (Connect Supabase Anytime)'}
            </h3>
            <p className="text-[13.5px] text-[#555555] mt-1 leading-relaxed">
              {backend === 'supabase'
                ? 'Uploads and catalog edits are saving directly to your Supabase PostgreSQL table and Storage buckets.'
                : 'Add the environment variables below in your Secrets panel to switch all uploads and catalog records straight to your Supabase project.'}
            </p>
          </div>
        </div>
      </div>

      {/* Required Env Variables (names only, never secret inputs) */}
      <div className="bg-white border border-[#e5e5e5] rounded-[4px] p-5">
        <h3 className="text-[14.5px] font-bold text-[#1a1a1a] flex items-center gap-2 mb-3">
          <ShieldCheck className="w-4 h-4 text-[#4c9a2a]" />
          Required Secrets (Configure in Settings &rarr; Secrets)
        </h3>
        <div className="divide-y divide-[#efefef] text-[13px]">
          {ENV_VARS.map((item) => (
            <div
              key={item.name}
              className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1"
            >
              <code className="font-mono font-semibold text-[#1a1a1a]">
                {item.name}
              </code>
              <span className="text-[#666666]">{item.note}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Schema SQL Block */}
      <div className="bg-white border border-[#e5e5e5] rounded-[4px] overflow-hidden">
        <div className="px-4 py-3 bg-[#f7f7f7] border-b border-[#e5e5e5] flex items-center justify-between gap-3">
          <div>
            <h3 className="text-[14px] font-bold text-[#1a1a1a]">
              Supabase SQL Schema (supabase/schema.sql)
            </h3>
            <p className="text-[12px] text-[#666]">
              Paste and run in Supabase Dashboard &rarr; SQL Editor
            </p>
          </div>
          <button
            type="button"
            onClick={() => void copySql()}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-[12.5px] font-semibold bg-[#b87b07] hover:bg-[#966305] text-white rounded-[3px] cursor-pointer shrink-0"
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5" />
                Copied
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                Copy SQL
              </>
            )}
          </button>
        </div>
        <pre className="p-4 text-[12px] leading-[1.55] bg-[#1e1e1e] text-[#e6e6e6] overflow-x-auto max-h-[420px]">
          <code>{schemaSql}</code>
        </pre>
      </div>
    </div>
  );
}
