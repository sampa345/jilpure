'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  Copy,
  Check,
  Download,
  Database,
  ShieldCheck,
  RefreshCw,
  CheckCircle2,
  XCircle,
  AlertTriangle,
} from 'lucide-react';

interface SupabaseHealthResult {
  configured: boolean;
  connected: boolean;
  backend: 'supabase' | 'local';
  latencyMs: number | null;
  tableReady: boolean;
  videoCount: number | null;
  buckets: { videos: boolean; thumbnails: boolean };
  checkedAt: string;
  message: string;
}

interface SupabaseSetupPanelProps {
  token: string;
  backend: 'supabase' | 'local';
  onUnauthorized: () => void;
}

const ENV_VARS = [
  {
    name: 'NEXT_PUBLIC_SUPABASE_URL',
    note: 'Your Supabase Project URL (Settings → API)',
  },
  {
    name: 'NEXT_PUBLIC_SUPABASE_ANON_KEY',
    note: 'Your Supabase public anon key',
  },
  {
    name: 'SUPABASE_SERVICE_ROLE_KEY',
    note: 'Server-only service role key for admin uploads and database writes',
  },
  {
    name: 'ADMIN_EMAIL',
    note: 'Authorized Supabase Auth admin email(s), comma-separated (or set app_metadata.role = "admin")',
  },
  {
    name: 'ADMIN_PASSCODE',
    note: 'Optional local fallback passcode (used only when Supabase Auth is not configured)',
  },
  {
    name: 'SESSION_SECRET',
    note: 'Optional 32+ char secret for local fallback sessions',
  },
];

export function SupabaseSetupPanel({
  token,
  backend,
  onUnauthorized,
}: SupabaseSetupPanelProps) {
  const [schemaSql, setSchemaSql] = useState<string>('');
  const [schemaLoading, setSchemaLoading] = useState(true);
  const [copied, setCopied] = useState(false);

  const [checking, setChecking] = useState(true);
  const [health, setHealth] = useState<SupabaseHealthResult | null>(null);
  const [healthError, setHealthError] = useState<string | null>(null);

  const checkConnection = useCallback(async () => {
    setChecking(true);
    setHealthError(null);
    try {
      const res = await fetch('/api/admin/supabase/health', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.status === 401) {
        onUnauthorized();
        return;
      }
      if (!res.ok) {
        setHealthError('Unable to check connection right now.');
        return;
      }
      const data = (await res.json()) as SupabaseHealthResult;
      setHealth(data);
    } catch {
      setHealthError('Network error while checking connection.');
    } finally {
      setChecking(false);
    }
  }, [token, onUnauthorized]);

  useEffect(() => {
    let cancelled = false;
    const headers = { Authorization: `Bearer ${token}` };

    fetch('/api/admin/supabase/schema', { headers })
      .then(async (res) => {
        if (cancelled) return;
        if (res.status === 401) {
          onUnauthorized();
          return;
        }
        const data = (await res.json()) as { schemaSql?: string };
        if (!cancelled && data.schemaSql) setSchemaSql(data.schemaSql);
      })
      .finally(() => {
        if (!cancelled) setSchemaLoading(false);
      });

    fetch('/api/admin/supabase/health', { headers })
      .then(async (res) => {
        if (cancelled) return;
        if (res.status === 401) {
          onUnauthorized();
          return;
        }
        if (!res.ok) {
          setHealthError('Unable to check connection right now.');
          return;
        }
        const data = (await res.json()) as SupabaseHealthResult;
        if (!cancelled) setHealth(data);
      })
      .catch(() => {
        if (!cancelled) setHealthError('Network error while checking connection.');
      })
      .finally(() => {
        if (!cancelled) setChecking(false);
      });

    return () => {
      cancelled = true;
    };
  }, [token, onUnauthorized]);

  async function copySql() {
    if (!schemaSql) return;
    try {
      await navigator.clipboard.writeText(schemaSql);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  function downloadSql() {
    if (!schemaSql) return;
    const blob = new Blob([schemaSql], { type: 'application/sql;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'schema.sql';
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  const allBucketsReady = Boolean(health?.buckets.videos && health?.buckets.thumbnails);
  const overallOk = Boolean(health?.connected && health?.tableReady && allBucketsReady);

  return (
    <div className="space-y-6 max-w-[980px]">
      {/* Connection Diagnostics Card */}
      <div className="bg-white border border-[#e5e5e5] rounded-[4px] p-5">
        <div className="flex flex-wrap items-start justify-between gap-4 mb-4">
          <div className="flex items-start gap-3">
            <Database className="w-5 h-5 text-[#b87b07] shrink-0 mt-0.5" />
            <div>
              <h3 className="text-[15.5px] font-bold text-[#1a1a1a]">
                Supabase Connection Check
              </h3>
              <p className="text-[13px] text-[#555555] mt-0.5">
                {health
                  ? health.message
                  : backend === 'supabase'
                    ? 'Verify live database table and storage bucket access.'
                    : 'Run a live check to verify your Supabase environment variables.'}
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={checking}
            onClick={() => void checkConnection()}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-[13px] font-semibold bg-[#b87b07] hover:bg-[#966305] disabled:opacity-60 text-white rounded-[3px] transition-colors cursor-pointer whitespace-nowrap"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${checking ? 'animate-spin' : ''}`} />
            {checking ? 'Checking...' : 'Check Connection'}
          </button>
        </div>

        {healthError && (
          <div className="mb-4 px-3.5 py-2.5 text-[13px] bg-[#fdf2f2] border border-[#f5c2c2] text-[#9b2c2c] rounded-[3px]">
            {healthError}
          </div>
        )}

        {health && (
          <>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              {/* Env Vars */}
              <div className="p-3.5 bg-[#fafafa] border border-[#ececec] rounded-[3px]">
                <p className="text-[12px] text-[#666] mb-1">Environment Config</p>
                <div className="flex items-center gap-1.5 text-[13.5px] font-bold">
                  {health.configured ? (
                    <>
                      <CheckCircle2 className="w-4 h-4 text-[#4c9a2a] shrink-0" />
                      <span className="text-[#2f6e17]">Configured</span>
                    </>
                  ) : (
                    <>
                      <AlertTriangle className="w-4 h-4 text-[#b87b07] shrink-0" />
                      <span className="text-[#8a5d05]">Not Set</span>
                    </>
                  )}
                </div>
              </div>

              {/* Videos Table */}
              <div className="p-3.5 bg-[#fafafa] border border-[#ececec] rounded-[3px]">
                <p className="text-[12px] text-[#666] mb-1">videos Table</p>
                <div className="flex items-center gap-1.5 text-[13.5px] font-bold tabular-nums">
                  {health.tableReady ? (
                    <>
                      <CheckCircle2 className="w-4 h-4 text-[#4c9a2a] shrink-0" />
                      <span className="text-[#2f6e17]">
                        Ready ({health.videoCount ?? 0})
                      </span>
                    </>
                  ) : (
                    <>
                      <XCircle className="w-4 h-4 text-[#b33a3a] shrink-0" />
                      <span className="text-[#9b2c2c]">Missing</span>
                    </>
                  )}
                </div>
              </div>

              {/* Storage Buckets */}
              <div className="p-3.5 bg-[#fafafa] border border-[#ececec] rounded-[3px]">
                <p className="text-[12px] text-[#666] mb-1">Storage Buckets</p>
                <div className="flex items-center gap-1.5 text-[13.5px] font-bold">
                  {allBucketsReady ? (
                    <>
                      <CheckCircle2 className="w-4 h-4 text-[#4c9a2a] shrink-0" />
                      <span className="text-[#2f6e17]">2 / 2 Ready</span>
                    </>
                  ) : (
                    <>
                      <XCircle className="w-4 h-4 text-[#b33a3a] shrink-0" />
                      <span className="text-[#9b2c2c]">
                        {(health.buckets.videos ? 1 : 0) + (health.buckets.thumbnails ? 1 : 0)} / 2 Ready
                      </span>
                    </>
                  )}
                </div>
              </div>

              {/* Latency */}
              <div className="p-3.5 bg-[#fafafa] border border-[#ececec] rounded-[3px]">
                <p className="text-[12px] text-[#666] mb-1">Response Time</p>
                <p className="text-[14px] font-bold text-[#1a1a1a] tabular-nums">
                  {health.latencyMs !== null ? `${health.latencyMs} ms` : '—'}
                </p>
              </div>
            </div>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[12px] text-[#666]">
              <span>
                Overall:{' '}
                <strong className={overallOk ? 'text-[#4c9a2a]' : 'text-[#b87b07]'}>
                  {overallOk
                    ? 'Connected & ready for uploads'
                    : health.configured
                      ? 'Action needed — run schema.sql in Supabase'
                      : 'Running in preview mode until Secrets are added'}
                </strong>
              </span>
              <span className="tabular-nums">
                Buckets: videos ({health.buckets.videos ? 'OK' : 'Missing'}) · thumbnails (
                {health.buckets.thumbnails ? 'OK' : 'Missing'})
              </span>
            </div>
          </>
        )}
      </div>

      {/* Required Env Variables (names only, never secret input fields) */}
      <div className="bg-white border border-[#e5e5e5] rounded-[4px] p-5">
        <h3 className="text-[14.5px] font-bold text-[#1a1a1a] flex items-center gap-2 mb-3">
          <ShieldCheck className="w-4 h-4 text-[#4c9a2a]" />
          Required Secrets (Settings → Secrets or Cloudflare Wrangler)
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

      {/* Schema SQL Block with Copy & Download */}
      <div className="bg-white border border-[#e5e5e5] rounded-[4px] overflow-hidden">
        <div className="px-4 py-3 bg-[#f7f7f7] border-b border-[#e5e5e5] flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-[14px] font-bold text-[#1a1a1a]">
              Supabase schema.sql
            </h3>
            <p className="text-[12px] text-[#666]">
              Paste and run in Supabase Dashboard → SQL Editor to create the table, RLS, and storage buckets
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={!schemaSql}
              onClick={downloadSql}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[12.5px] font-semibold bg-white border border-[#d4d4d4] hover:border-[#b87b07] text-[#262626] rounded-[3px] cursor-pointer disabled:opacity-50"
            >
              <Download className="w-3.5 h-3.5" />
              Download .sql
            </button>
            <button
              type="button"
              disabled={!schemaSql}
              onClick={() => void copySql()}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-[12.5px] font-semibold bg-[#b87b07] hover:bg-[#966305] text-white rounded-[3px] cursor-pointer disabled:opacity-50"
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
        </div>
        <pre className="p-4 text-[12px] leading-[1.55] bg-[#1e1e1e] text-[#e6e6e6] overflow-x-auto max-h-[460px]">
          <code>{schemaLoading ? '-- Loading schema.sql...' : schemaSql}</code>
        </pre>
      </div>
    </div>
  );
}
