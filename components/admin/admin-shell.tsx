'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  onIdTokenChanged,
  signInWithPopup,
  signOut,
  type User as FirebaseUser,
} from 'firebase/auth';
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
  LogIn,
  FolderTree,
  CloudDownload,
  Megaphone,
} from 'lucide-react';
import { CATEGORIES, type CategoryInfo, type VideoItem } from '@/lib/videos';
import {
  createGoogleProvider,
  getFirebaseAuth,
  isFirebaseClientConfigured,
} from '@/lib/firebase-client';
import { VideoUploaderForm } from './video-uploader-form';
import { EmbedImportPanel } from './embed-import-panel';
import { DoodStreamSyncPanel } from './doodstream-sync-panel';
import { VideosManagerTable } from './videos-manager-table';
import { CategoriesManagerPanel } from './categories-manager-panel';
import { AdsterraSettingsPanel } from './adsterra-settings-panel';
import { SupabaseSetupPanel } from './supabase-setup-panel';
import { VideoThumbnail } from '../video-thumbnail';

type AdminTab =
  | 'overview'
  | 'import'
  | 'doodstream'
  | 'upload'
  | 'videos'
  | 'categories'
  | 'ads'
  | 'supabase';

function formatFirebaseAuthError(error: unknown): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code)
      : '';

  switch (code) {
    case 'auth/popup-closed-by-user':
      return 'Google sign-in popup was closed before finishing. Please try again.';
    case 'auth/popup-blocked':
      return 'The sign-in popup was blocked by your browser. Allow popups for this site and try again.';
    case 'auth/cancelled-popup-request':
      return 'Sign-in was cancelled. Please click Sign in with Google again.';
    case 'auth/unauthorized-domain':
      return 'This domain is not authorized in Firebase Authentication. Add your live domain (e.g., your *.workers.dev URL) under Firebase Console → Authentication → Settings → Authorized domains.';
    case 'auth/network-request-failed':
      return 'Network error while contacting Firebase Authentication. Check your connection and try again.';
    case 'auth/operation-not-allowed':
      return 'Google Sign-In is disabled in this Firebase project. Enable Google under Firebase Console → Authentication → Sign-in method.';
    default:
      return error instanceof Error && error.message
        ? error.message
        : 'Google sign-in failed. Please try again.';
  }
}

export function AdminShell() {
  const [authLoading, setAuthLoading] = useState(true);
  const [hasAdminEmailAllowlist, setHasAdminEmailAllowlist] = useState(false);
  const [backend, setBackend] = useState<'supabase' | 'local'>('local');

  // Firebase ID token kept strictly in React memory (never localStorage/sessionStorage)
  const [token, setToken] = useState<string | null>(null);
  const [adminEmail, setAdminEmail] = useState('');
  const [pendingSignedInEmail, setPendingSignedInEmail] = useState<string | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authBusy, setAuthBusy] = useState(false);

  const [tab, setTab] = useState<AdminTab>('overview');
  const [videos, setVideos] = useState<VideoItem[]>([]);
  const [categories, setCategories] = useState<CategoryInfo[]>(CATEGORIES);
  const [categoriesTableReady, setCategoriesTableReady] = useState(true);
  const [loadingVideos, setLoadingVideos] = useState(false);
  const [editingVideo, setEditingVideo] = useState<VideoItem | null>(null);
  const [notice, setNotice] = useState<{ msg: string; tone: 'success' | 'error' } | null>(null);

  const notify = useCallback((msg: string, tone: 'success' | 'error' = 'success') => {
    setNotice({ msg, tone });
    window.setTimeout(() => {
      setNotice((prev) => (prev?.msg === msg ? null : prev));
    }, 3800);
  }, []);

  const fetchCategories = useCallback(async (authToken: string) => {
    try {
      const res = await fetch('/api/admin/categories', {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (!res.ok) return;
      const data = (await res.json().catch(() => ({}))) as {
        categories?: CategoryInfo[];
        tableReady?: boolean;
      };
      if (Array.isArray(data.categories)) {
        setCategories(data.categories);
      }
      if (typeof data.tableReady === 'boolean') {
        setCategoriesTableReady(data.tableReady);
      }
    } catch {
      // Keep current category list if network call fails
    }
  }, []);

  const fetchVideos = useCallback(async (authToken: string) => {
    setLoadingVideos(true);
    try {
      const res = await fetch('/api/admin/videos', {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (res.status === 401 || res.status === 403) {
        const errBody = (await res.json().catch(() => ({}))) as { error?: string };
        setToken(null);
        setAuthError(
          errBody.error ??
            'Your admin session could not be verified. Please sign in with Google again.'
        );
        return;
      }
      const data = (await res.json().catch(() => ({}))) as {
        videos?: VideoItem[];
        backend?: 'supabase' | 'local';
        error?: string;
      };
      if (!res.ok) {
        notify(
          data.error ??
            'Unable to load videos from Supabase. Open the Supabase & SQL tab to check your connection.',
          'error'
        );
        return;
      }
      if (data.videos) setVideos(data.videos);
      if (data.backend) setBackend(data.backend);
    } catch {
      notify('Network error while loading videos.', 'error');
    } finally {
      setLoadingVideos(false);
    }
  }, [notify]);

  const verifyFirebaseUser = useCallback(
    async (user: FirebaseUser, loadList: boolean) => {
      const idToken = await user.getIdToken();
      const res = await fetch('/api/admin/auth/verify', {
        method: 'POST',
        headers: { Authorization: `Bearer ${idToken}` },
      });

      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        adminEmail?: string;
        error?: string;
      };

      if (!res.ok || !data.ok) {
        setToken(null);
        setVideos([]);
        setPendingSignedInEmail(user.email ?? null);
        setAuthError(
          data.error ?? 'This Google account is not authorized to access Admin Studio.'
        );
        return false;
      }

      setAuthError(null);
      setPendingSignedInEmail(null);
      setAdminEmail(data.adminEmail ?? user.email ?? 'Admin');
      setToken(idToken);
      if (loadList) {
        await Promise.all([fetchVideos(idToken), fetchCategories(idToken)]);
      }
      return true;
    },
    [fetchVideos, fetchCategories]
  );

  useEffect(() => {
    let active = true;
    let initialResolved = false;

    const auth = getFirebaseAuth();

    async function loadStatus() {
      try {
        const res = await fetch('/api/admin/auth/status');
        if (!res.ok) return;
        const data = (await res.json()) as {
          hasAdminEmailAllowlist?: boolean;
          backend?: 'supabase' | 'local';
        };
        if (active) {
          setHasAdminEmailAllowlist(Boolean(data.hasAdminEmailAllowlist));
          if (data.backend) setBackend(data.backend);
        }
      } catch {
        // Ignore transient status fetch failure
      } finally {
        if (active && !auth) {
          setAuthError(
            'Firebase client configuration is missing. Check firebase-applet-config.json.'
          );
          setAuthLoading(false);
        }
      }
    }

    void loadStatus();

    if (!auth) {
      return () => {
        active = false;
      };
    }

    const unsubscribe = onIdTokenChanged(auth, (user) => {
      if (!active) return;

      if (!user) {
        setToken(null);
        setAdminEmail('');
        setPendingSignedInEmail(null);
        setVideos([]);
        if (!initialResolved) {
          initialResolved = true;
          setAuthLoading(false);
        }
        return;
      }

      void (async () => {
        try {
          await verifyFirebaseUser(user, !initialResolved);
        } catch {
          if (active) {
            setToken(null);
            setAuthError('Unable to verify your Google sign-in session. Please try again.');
          }
        } finally {
          if (active && !initialResolved) {
            initialResolved = true;
            setAuthLoading(false);
          }
        }
      })();
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, [verifyFirebaseUser]);

  async function handleGoogleSignIn() {
    setAuthError(null);
    const auth = getFirebaseAuth();
    if (!auth || !isFirebaseClientConfigured()) {
      setAuthError('Firebase Authentication is not configured in this build.');
      return;
    }

    setAuthBusy(true);
    try {
      const cred = await signInWithPopup(auth, createGoogleProvider());
      await verifyFirebaseUser(cred.user, true);
    } catch (error) {
      setAuthError(formatFirebaseAuthError(error));
    } finally {
      setAuthBusy(false);
    }
  }

  async function handleSignOut() {
    setToken(null);
    setAdminEmail('');
    setPendingSignedInEmail(null);
    setAuthError(null);
    setVideos([]);
    setEditingVideo(null);

    const auth = getFirebaseAuth();
    if (auth) {
      await signOut(auth).catch(() => {});
    }
    await fetch('/api/admin/auth/logout', { method: 'POST' }).catch(() => {});
  }

  const handleUnauthorized = useCallback(() => {
    setToken(null);
    setAuthError(
      'Your Firebase session expired or is not authorized. Please sign in with Google again.'
    );
  }, []);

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

  // Strictly gated Admin Login Screen (Firebase Google Sign-In ONLY)
  if (!token) {
    return (
      <div className="max-w-[440px] mx-auto px-4 py-14 sm:py-20">
        <div className="bg-white border border-[#e2e2e2] rounded-[4px] p-6 sm:p-7 shadow-sm">
          <div className="w-11 h-11 rounded-md bg-[#303030] text-white flex items-center justify-center mb-4">
            <Lock className="w-5 h-5" />
          </div>

          <h1 className="text-[22px] font-bold text-[#1a1a1a] mb-1">
            Admin Login
          </h1>
          <p className="text-[13.5px] text-[#555555] mb-4 leading-relaxed">
            Sign in with your authorized Google account to manage videos, metadata imports, and Supabase storage settings.
          </p>

          <p className="mb-5 inline-flex items-center gap-1.5 text-[12px] font-semibold text-[#2f6e17]">
            <ShieldCheck className="w-4 h-4 text-[#4c9a2a]" />
            Secured by Firebase Authentication
          </p>

          {authError && (
            <div className="mb-4 px-3.5 py-2.5 text-[13px] bg-[#fdf2f2] border border-[#f5c2c2] text-[#9b2c2c] rounded-[3px] leading-relaxed">
              {authError}
            </div>
          )}

          <div className="space-y-3">
            <button
              type="button"
              disabled={authBusy}
              onClick={() => void handleGoogleSignIn()}
              className="w-full h-[44px] bg-[#b87b07] hover:bg-[#966305] disabled:opacity-60 text-white text-[14px] font-semibold rounded-[3px] transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              {authBusy ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Signing in...
                </>
              ) : (
                <>
                  <LogIn className="w-4 h-4" />
                  Sign in with Google
                </>
              )}
            </button>

            {pendingSignedInEmail && (
              <button
                type="button"
                onClick={() => void handleSignOut()}
                className="w-full h-[38px] bg-[#efefef] hover:bg-[#e2e2e2] text-[#333] text-[13px] font-medium rounded-[3px] transition-colors cursor-pointer"
              >
                Sign out ({pendingSignedInEmail})
              </button>
            )}
          </div>

          <p className="mt-4 text-[12px] leading-relaxed text-[#666666]">
            {hasAdminEmailAllowlist ? (
              <>
                Only the Gmail address configured in <code className="font-mono text-[11px]">ADMIN_EMAIL</code> can access Admin Studio. Videos and uploads continue to use Supabase.
              </>
            ) : (
              <>
                Set <code className="font-mono text-[11px]">ADMIN_EMAIL</code> in Settings → Secrets (or Cloudflare Variables &amp; Secrets) to your Gmail address so your Google login is authorized.
              </>
            )}
          </p>

          <div className="mt-5 pt-4 border-t border-[#efefef] text-center">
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
    { key: 'doodstream', label: 'DoodStream Sync', icon: CloudDownload },
    { key: 'upload', label: editingVideo ? 'Edit Video' : 'Upload Video', icon: UploadCloud },
    { key: 'videos', label: 'Manage Videos', icon: Film },
    { key: 'categories', label: 'Categories', icon: FolderTree },
    { key: 'ads', label: 'Adsterra Ads', icon: Megaphone },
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
              {adminEmail} · Firebase Auth
            </span>
          </div>
          <p className="text-[13px] text-[#666666] mt-0.5">
            Upload videos, manage categories, assign Sri Lanka &amp; India pages, and verify Supabase storage.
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
                  : stats.totalViews >= 1000
                    ? `${Math.round(stats.totalViews / 1000)}K`
                    : stats.totalViews}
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
              {stats.topCategories.length > 0 ? (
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
              ) : (
                <p className="text-[13px] text-[#666] py-8 text-center">
                  No categories populated yet.
                </p>
              )}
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
              ) : videos.length > 0 ? (
                <div className="divide-y divide-[#efefef]">
                  {videos.slice(0, 5).map((v) => (
                    <div
                      key={v.id}
                      className="py-2.5 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-16 aspect-video rounded-[2px] shrink-0 overflow-hidden bg-[#242424]">
                          <VideoThumbnail src={v.thumbnail} alt={v.title} />
                        </div>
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
              ) : (
                <p className="text-[13px] text-[#666] py-8 text-center">
                  No videos added yet. Click <strong>New Upload</strong> or open <strong>Import Embed</strong>.
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {tab === 'upload' && (
        <VideoUploaderForm
          key={editingVideo?.id ?? 'new-upload'}
          token={token}
          categories={categories}
          editingVideo={editingVideo}
          onUnauthorized={handleUnauthorized}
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
          categories={categories}
          onUnauthorized={handleUnauthorized}
          onSuccess={async (video) => {
            await fetchVideos(token);
            setTab('videos');
            notify(`Imported "${video.title}" successfully.`);
          }}
        />
      )}

      {tab === 'doodstream' && (
        <DoodStreamSyncPanel
          token={token}
          categories={categories}
          onUnauthorized={handleUnauthorized}
          onNotify={notify}
          onComplete={async () => {
            await fetchVideos(token);
          }}
        />
      )}

      {tab === 'videos' && (
        <VideosManagerTable
          videos={videos}
          categories={categories}
          token={token}
          onUnauthorized={handleUnauthorized}
          onNotify={notify}
          onRefresh={() => fetchVideos(token)}
          onEdit={(video) => {
            setEditingVideo(video);
            setTab('upload');
          }}
        />
      )}

      {tab === 'categories' && (
        <CategoriesManagerPanel
          categories={categories}
          videos={videos}
          tableReady={categoriesTableReady}
          token={token}
          onUnauthorized={handleUnauthorized}
          onNotify={notify}
          onRefresh={async () => {
            await Promise.all([fetchCategories(token), fetchVideos(token)]);
          }}
        />
      )}

      {tab === 'ads' && (
        <AdsterraSettingsPanel
          token={token}
          onUnauthorized={handleUnauthorized}
          onNotify={notify}
        />
      )}

      {tab === 'supabase' && (
        <SupabaseSetupPanel
          token={token}
          backend={backend}
          onUnauthorized={handleUnauthorized}
        />
      )}
    </div>
  );
}
