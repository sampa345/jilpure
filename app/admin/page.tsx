import type { Metadata } from 'next';
import { AdminShell } from '@/components/admin/admin-shell';
import { SUPABASE_SCHEMA_SQL } from '@/lib/supabase-schema.ts';

export const metadata: Metadata = {
  title: 'Admin Studio — VidNest',
  description: 'Upload and manage HD videos, categories, and Supabase storage.',
};

export const dynamic = 'force-dynamic';

export default function AdminPage() {
  return <AdminShell schemaSql={SUPABASE_SCHEMA_SQL} />;
}
