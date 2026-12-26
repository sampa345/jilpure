'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  LayoutDashboard,
  UploadCloud,
  Film,
  Database,
  LogOut,
  Lock,
  Loader2,
  CheckCircle2,
  AlertCircle,
  ArrowLeft,
  ShieldCheck,
  Link2,
  Eye,
  EyeOff,
} from 'lucide-react';
import type { VideoItem } from '@/lib/videos';
import { VideoUploaderForm } from './video-uploader-form';
import { EmbedImportPanel } from './embed-import-panel';
import { VideosManagerTable } from './videos-manager-table';
import { SupabaseSetupPanel } from './supabase-setup-panel';

type AdminTab = 'overview' | 'upload' | 'import' | 'videos' | 'supabase';

export function AdminShell() {
  const [authLoading, setAuthLoading] = useState(true);
  const [authMode, setAuthMode] = useState<'supabase' | 'local'>('local');
  const [needsSetup, setNeedsSetup] = useState(false);
  const [requiresEmail, setRequiresEmail] = useState(true);
  const [hasAdminEmailAllowlist, setHasAdminEmailAllowlist] = useState(false);
  const [backend, setBackend] = useState<'supabase' | 'local'>('local');

  // Session Bearer token kept strictly in React memory (never localStorage)
  const [token, setToken] = useState<string | null>(null);
  const [adminEmail, setAdminEmail] = useState('');
  const [emailInput, setEmailInput] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authBusy, setAuthBusy] = useState(false);

  const [tab, setTab] = useState<AdminTab>('overview');
  const [videos, setVideos] = useState<VideoItem[]>([]);
  const [loadingVideos, setLoadingVideos] = useState(false);
  const [editingVideo, setEditingVideo] = useState<VideoItem | null>(null);
  const [notice, setNotice] = useState<{ msg: string; tone: 'success' | 'error' } | null>(null);

  const notify = useCallback((msg: string, tone: 'success' | 'error' = 'success') => {
    setNotice({ msg, tone });
    window.setTimeout(() => {
      setNotice((prev) => (prev?.msg === msg ? null : prev));
    }, 3800);
  }, []);

  useEffect(() => {
    let active = true;
    async function loadStatus() {
      try {
        const res = await fetch('/api/admin/auth/status');
        if (!res.ok) return;
        const data = (await res.json()) as {
          authMode?: 'supabase' | 'local';
          needsSetup: boolean;
          requiresEmail: boolean;
          hasAdminEmailAllowlist?: boolean;
          backend: 'supabase' | 'local';
        };
        if (active) {
          setAuthMode(data.authMode ?? 'local');
          setNeedsSetup(data.needsSetup);
          setRequiresEmail(data.requiresEmail);
          setHasAdminEmailAllowlist(Boolean(data.hasAdminEmailAllowlist));
          setBackend(data.backend);
        }
      } finally {
        if (active) setAuthLoading(false);
      }
    }
    void loadStatus();
    return () => {
      active = false;
    };
  }, []);

  const fetchVideos = useCallback(async (authToken: string) => {
    setLoadingVideos(true);
    try {
      const res = await fetch('/api/admin/videos', {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (res.status === 401) {
        setToken(null);
        setAuthError(
          'Your admin session could not be verified. Please check your Supabase Auth credentials and try signing in again.'
        );
        return;
      }
      const data = (await res.json()) as {
        videos?: VideoItem[];
        backend?: 'supabase' | 'local';
      };
      if (data.videos) setVideos(data.videos);
      if (data.backend) setBackend(data.backend);
    } finally {
      setLoadingVideos(false);
    }
  }, []);

  async function handleAuthSubmit(e: React.FormEvent) {
    e.preventDefault();
    setAuthError(null);

    if (needsSetup) {
      if (!emailInput.trim()) {
        setAuthError('Please enter an admin email address.');
        return;
      }
      if (password.length < 8) {
        setAuthError('Password must be at least 8 characters.');
        return;
      }
      if (password !== confirmPassword) {
        setAuthError('Passwords do not match.');
        return;
      }
    }

    setAuthBusy(true);
    try {
      const endpoint = needsSetup ? '/api/admin/auth/setup' : '/api/admin/auth/login';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: emailInput.trim(),
          password,
        }),
      });
      const data = (await res.json()) as {
        token?: string;
        adminEmail?: string;
        authMode?: 'supabase' | 'local';
        error?: string;
      };
      if (!res.ok || !data.token) {
        setAuthError(data.error ?? 'Authentication failed.');
        return;
      }
      if (data.authMode) setAuthMode(data.authMode);
      setNeedsSetup(false);
      setRequiresEmail(data.authMode === 'supabase' || Boolean(emailInput.trim()));
      setAdminEmail(data.adminEmail ?? (emailInput.trim() || 'Admin'));
      setPassword('');
      setConfirmPassword('');
      setToken(data.token);
      await fetchVideos(data.token);
    } catch {
      setAuthError('Unable to reach server.');
    } finally {
      setAuthBusy(false);
    }
  }

  async function handleSignOut() {
    const activeToken = token;
    setToken(null);
    setVideos([]);
    setEditingVideo(null);
    if (activeToken) {
      await fetch('/api/admin/auth/logout', {
        method: 'POST',
        headers: { Authorization: `Bearer ${activeToken}` },
      }).catch(() => {});
    }
  }

  const stats = useMemo(() => {
    const totalVideos = videos.length;
    const publishedCount = videos.filter((v) => (v.status ?? 'published') === 'published').length;
    const draftCount = totalVideos - publishedCount;
    const totalViews = videos.reduce((acc, v) => acc + v.views, 0);
    const avgRating =
      totalVideos > 0
        ? Math.round(videos.reduce((acc, v) => acc + v.rating, 0) / totalVideos)
        : 0;
    const sriLankaCount = videos.filter((v) => v.region === 'sri-lanka').length;
    const indiaCount = videos.filter((v) => v.region === 'india').length;

    const categoryMap = new Map<string, number>();
    for (const v of videos) {
      categoryMap.set(v.category, (categoryMap.get(v.category) ?? 0) + 1);
    }
    const topCategories = Array.from(categoryMap.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6);

    return {
      totalVideos,
      publishedCount,
      draftCount,
      totalViews,
      avgRating,
      sriLankaCount,
      indiaCount,
      topCategories,
    };
  }, [videos]);

  if (authLoading) {
    return (
      <div className="max-w-[440px] mx-auto px-4 py-24 text-center text-[#555]">
        <Loader2 className="w-6 h-6 animate-spin mx-auto mb-2 text-[#b87b07]" />
        Loading Admin Login...
      </div>
    );
  }

  // Strictly gated Admin Login / First-Run Setup Screen
  if (!token) {
    return (
      <div className="max-w-[440px] mx-auto px-4 py-14 sm:py-20">
        <div className="bg-white border border-[#e2e2e2] rounded-[4px] p-6 sm:p-7 shadow-sm">
          <div className="w-11 h-11 rounded-md bg-[#303030] text-white flex items-center justify-center mb-4">
            <Lock className="w-5 h-5" />
          </div>

          <h1 className="text-[22px] font-bold text-[#1a1a1a] mb-1">
            {needsSetup ? 'Create Admin Account' : 'Admin Login'}
          </h1>
          <p className="text-[13.5px] text-[#555555] mb-5 leading-relaxed">
            {authMode === 'supabase'
              ? 'Sign in with your authorized Supabase Authentication email and password to manage videos, metadata imports, and database setup.'
              : needsSetup
                ? 'Supabase Auth is not configured yet. Create a temporary preview admin email and password, or add your Supabase credentials in Settings → Secrets.'
                : 'Sign in with your administrator credentials to access video uploads, catalog management, and Supabase diagnostics.'}
          </p>
          {authMode === 'supabase' && (
            <p className="mb-4 inline-flex items-center gap-1.5 text-[12px] font-semibold text-[#2f6e17]">
              <ShieldCheck className="w-4 h-4 text-[#4c9a2a]" />
              Secured by Supabase Authentication
            </p>
          )}

          {authError && (
            <div className="mb-4 px-3.5 py-2.5 text-[13px] bg-[#fdf2f2] border border-[#f5c2c2] text-[#9b2c2c] rounded-[3px]">
              {authError}
            </div>
          )}

          <form onSubmit={(e) => void handleAuthSubmit(e)} className="space-y-4">
            {(needsSetup || authMode === 'supabase' || requiresEmail) && (
              <div>
                <label
                  htmlFor="admin-email"
                  className="block text-[13px] font-semibold text-[#1a1a1a] mb-1.5"
                >
                  Admin email
                </label>
                <input
                  id="admin-email"
                  type="email"
                  inputMode="email"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  required
                  value={emailInput}
                  onChange={(e) => setEmailInput(e.target.value)}
                  placeholder="yourname@gmail.com"
                  autoComplete="email"
                  className="w-full h-[40px] px-3 text-[14px] border border-[#d6d6d6] rounded-[3px] focus:outline-none focus:border-[#b87b07]"
                />
              </div>
            )}

            <div>
              <label
                htmlFor="admin-password"
                className="block text-[13px] font-semibold text-[#1a1a1a] mb-1.5"
              >
                {needsSetup ? 'Admin password (min. 8 characters)' : 'Admin password'}
              </label>
              <div className="relative">
                <input
                  id="admin-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete={needsSetup ? 'new-password' : 'current-password'}
                  className="w-full h-[40px] pl-3 pr-10 text-[14px] border border-[#d6d6d6] rounded-[3px] focus:outline-none focus:border-[#b87b07]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#666] hover:text-[#1a1a1a] cursor-pointer"
                >
                  {showPassword ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>

            {needsSetup && (
              <div>
                <label
                  htmlFor="admin-password-confirm"
                  className="block text-[13px] font-semibold text-[#1a1a1a] mb-1.5"
                >
                  Confirm password
                </label>
                <input
                  id="admin-password-confirm"
                  type="password"
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  autoComplete="new-password"
                  className="w-full h-[40px] px-3 text-[14px] border border-[#d6d6d6] rounded-[3px] focus:outline-none focus:border-[#b87b07]"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={authBusy}
              className="w-full h-[42px] bg-[#b87b07] hover:bg-[#966305] disabled:opacity-60 text-white text-[14px] font-semibold rounded-[3px] transition-colors cursor-pointer"
            >
              {authBusy
                ? 'Signing in...'
                : needsSetup
                  ? 'Create account & enter panel'
                  : authMode === 'supabase'
                    ? 'Sign in with Supabase'
                    : 'Sign in as Admin'}
            </button>
          </form>

          <p className="mt-4 text-[12px] leading-relaxed text-[#666666]">
            {authMode === 'supabase' ? (
              <>
                Make sure your Gmail account is added and confirmed under{' '}
                <strong>Supabase → Authentication → Users</strong>
                {!hasAdminEmailAllowlist
                  ? ', and has app_metadata.role = "admin" (or set ADMIN_EMAIL in Secrets).'
                  : '.'}
              </>
            ) : (
              <>
                Supabase Auth secrets are not configured in this environment yet. Set{' '}
                <code className="font-mono text-[11px]">NEXT_PUBLIC_SUPABASE_URL</code>,{' '}
                <code className="font-mono text-[11px]">NEXT_PUBLIC_SUPABASE_ANON_KEY</code>, and{' '}
                <code className="font-mono text-[11px]">ADMIN_EMAIL</code> in Settings → Secrets
                or Cloudflare Variables to enable live Supabase login.
              </>
            )}
          </p>

          <div className="mt-4 pt-4 border-t border-[#efefef] text-center">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 text-[13px] text-[#555] hover:text-[#b87b07]"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back to VidNest
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const tabs: Array<{ key: AdminTab; label: string; icon: typeof LayoutDashboard }> = [
    { key: 'overview', label: 'Overview', icon: LayoutDashboard },
    { key: 'import', label: 'Import Embed', icon: Link2 },
    { key: 'upload', label: editingVideo ? 'Edit Video' : 'Upload Video', icon: UploadCloud },
    { key: 'videos', label: 'Manage Videos', icon: Film },
    { key: 'supabase', label: 'Supabase & SQL', icon: Database },
  ];

  return (
    <div className="max-w-[1440px] mx-auto px-4 lg:px-6 pt-5 pb-12">
      {/* Header row */}
      <div className="flex flex-wrap items-center justify-between gap-4 pb-4 mb-5 border-b border-[#e5e5e5]">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-[24px] font-bold tracking-tight text-[#1a1a1a]">
              Video Admin Studio
            </h1>
            <span className="inline-flex items-center gap-1 text-[12px] font-medium text-[#4c9a2a]">
              <ShieldCheck className="w-3.5 h-3.5" />
              {adminEmail}
              {authMode === 'supabase' ? ' · Supabase Auth' : ' · Preview Auth'}
            </span>
          </div>
          <p className="text-[13px] text-[#666666] mt-0.5">
            Upload videos, assign Sri Lanka &amp; India pages, verify Supabase connection, and download schema.sql.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              setEditingVideo(null);
              setTab('upload');
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-[13px] font-semibold bg-[#b87b07] hover:bg-[#966305] text-white rounded-[3px] transition-colors cursor-pointer whitespace-nowrap"
          >
            <UploadCloud className="w-4 h-4" />
            New Upload
          </button>
          <button
            type="button"
            onClick={() => void handleSignOut()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-[13px] font-medium bg-[#efefef] hover:bg-[#e2e2e2] text-[#333] rounded-[3px] transition-colors cursor-pointer whitespace-nowrap"
          >
            <LogOut className="w-4 h-4" />
            Sign out
          </button>
        </div>
      </div>

      {/* Inline Toast Notice */}
      {notice && (
        <div
          className={`mb-5 px-4 py-2.5 rounded-[4px] flex items-center gap-2 text-[13.5px] font-medium border ${
            notice.tone === 'success'
              ? 'bg-[#f4fbf1] border-[#b8dfa8] text-[#2f6e17]'
              : 'bg-[#fdf2f2] border-[#f5c2c2] text-[#9b2c2c]'
          }`}
        >
          {notice.tone === 'success' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0" />
          )}
          {notice.msg}
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="flex items-center gap-1 overflow-x-auto no-scrollbar border-b border-[#ececec] mb-6">
        {tabs.map((item) => {
          const Icon = item.icon;
          const active = tab === item.key;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => {
                if (item.key !== 'upload') setEditingVideo(null);
                setTab(item.key);
              }}
              className={`inline-flex items-center gap-2 px-4 py-2.5 text-[13.5px] border-b-2 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                active
                  ? 'border-[#b87b07] text-[#1a1a1a] font-semibold'
                  : 'border-transparent text-[#555555] hover:text-[#b87b07]'
              }`}
            >
              <Icon className="w-4 h-4" />
              {item.label}
            </button>
          );
        })}
      </div>

      {/* Tab Content */}
      {tab === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-[#e5e5e5] rounded-[4px] p-4">
              <p className="text-[12.5px] text-[#666] mb-1">Total Videos</p>
              <p className="text-[26px] font-bold text-[#1a1a1a] tabular-nums">
                {stats.totalVideos}
              </p>
              <p className="text-[12px] text-[#4c9a2a] font-medium mt-1 tabular-nums">
                {stats.publishedCount} published · {stats.draftCount} draft
              </p>
            </div>
            <div className="bg-white border border-[#e5e5e5] rounded-[4px] p-4">
              <p className="text-[12.5px] text-[#666] mb-1">Cumulative Views</p>
              <p className="text-[26px] font-bold text-[#1a1a1a] tabular-nums">
                {stats.totalViews >= 1_000_000
                  ? `${(stats.totalViews / 1_000_000).toFixed(2)}M`
                  : `${Math.round(stats.totalViews / 1000)}K`}
              </p>
              <p className="text-[12px] text-[#666] mt-1">Across catalog</p>
            </div>
            <div className="bg-white border border-[#e5e5e5] rounded-[4px] p-4">
              <p className="text-[12.5px] text-[#666] mb-1">Regional Pages</p>
              <p className="text-[26px] font-bold text-[#1a1a1a] tabular-nums">
                {stats.sriLankaCount + stats.indiaCount}
              </p>
              <p className="text-[12px] text-[#666] mt-1 tabular-nums">
                Sri Lanka ({stats.sriLankaCount}) · India ({stats.indiaCount})
              </p>
            </div>
            <div className="bg-white border border-[#e5e5e5] rounded-[4px] p-4">
              <p className="text-[12.5px] text-[#666] mb-1">Average Rating</p>
              <p className="text-[26px] font-bold text-[#4c9a2a] tabular-nums">
                {stats.avgRating}%
              </p>
              <p className="text-[12px] text-[#666] mt-1">Viewer approval</p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-5 bg-white border border-[#e5e5e5] rounded-[4px] p-5">
              <h2 className="text-[15px] font-bold text-[#1a1a1a] mb-4">
                Top Categories
              </h2>
              <div className="space-y-3">
                {stats.topCategories.map(([cat, count]) => {
                  const pct =
                    stats.totalVideos > 0 ? Math.round((count / stats.totalVideos) * 100) : 0;
                  return (
                    <div key={cat}>
                      <div className="flex items-center justify-between text-[13px] mb-1">
                        <span className="font-medium text-[#222]">{cat}</span>
                        <span className="text-[#666] tabular-nums">{count} videos</span>
                      </div>
                      <div className="w-full h-2 bg-[#efefef] rounded-full overflow-hidden">
                        <div
                          className="h-full bg-[#b87b07] rounded-full"
                          style={{ width: `${Math.max(pct, 6)}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="lg:col-span-7 bg-white border border-[#e5e5e5] rounded-[4px] p-5">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-[15px] font-bold text-[#1a1a1a]">
                  Latest Uploads
                </h2>
                <button
                  type="button"
                  onClick={() => setTab('videos')}
                  className="text-[12.5px] font-semibold text-[#b87b07] hover:underline cursor-pointer"
                >
                  Manage all &rsaquo;
                </button>
              </div>
              {loadingVideos ? (
                <p className="text-[13px] text-[#666] py-8 text-center">Loading...</p>
              ) : (
                <div className="divide-y divide-[#efefef]">
                  {videos.slice(0, 5).map((v) => (
                    <div
                      key={v.id}
                      className="py-2.5 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <img
                          src={v.thumbnail}
                          alt={v.title}
                          referrerPolicy="no-referrer"
                          className="w-16 aspect-video object-cover rounded-[2px] shrink-0 bg-[#eee]"
                        />
                        <div className="min-w-0">
                          <p className="text-[13px] font-semibold text-[#1a1a1a] truncate">
                            {v.title}
                          </p>
                          <p className="text-[11.5px] text-[#666] tabular-nums">
                            {v.category} · {v.duration} · {v.viewsLabel} views
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingVideo(v);
                          setTab('upload');
                        }}
                        className="text-[12px] font-semibold text-[#b87b07] hover:underline shrink-0 cursor-pointer"
                      >
                        Edit
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {tab === 'upload' && (
        <VideoUploaderForm
          key={editingVideo?.id ?? 'new-upload'}
          token={token}
          editingVideo={editingVideo}
          onUnauthorized={() => setToken(null)}
          onCancel={
            editingVideo
              ? () => {
                  setEditingVideo(null);
                  setTab('videos');
                }
              : undefined
          }
          onSuccess={async (video, isEdit) => {
            await fetchVideos(token);
            setEditingVideo(null);
            setTab('videos');
            notify(
              isEdit
                ? `Updated "${video.title}".`
                : `Uploaded "${video.title}" successfully.`
            );
          }}
        />
      )}

      {tab === 'import' && (
        <EmbedImportPanel
          token={token}
          onUnauthorized={() => setToken(null)}
          onSuccess={async (video) => {
            await fetchVideos(token);
            setTab('videos');
            notify(`Imported "${video.title}" successfully.`);
          }}
        />
      )}

      {tab === 'videos' && (
        <VideosManagerTable
          videos={videos}
          token={token}
          onUnauthorized={() => setToken(null)}
          onNotify={notify}
          onRefresh={() => fetchVideos(token)}
          onEdit={(video) => {
            setEditingVideo(video);
            setTab('upload');
          }}
        />
      )}

      {tab === 'supabase' && (
        <SupabaseSetupPanel
          token={token}
          backend={backend}
          onUnauthorized={() => setToken(null)}
        />
      )}
    </div>
  );
}
