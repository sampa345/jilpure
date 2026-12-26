import type { Metadata } from 'next';
import { AdminShell } from '@/components/admin/admin-shell';

export const metadata: Metadata = {
  title: 'Admin Login — VidNest',
  description: 'Sign in as administrator to upload and manage videos on VidNest.',
};

export const dynamic = 'force-dynamic';

export default function AdminPage() {
  return <AdminShell />;
}
