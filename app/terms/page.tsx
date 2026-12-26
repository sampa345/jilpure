import type { Metadata } from 'next';
import { InfoPageShell } from '@/components/info-page-shell';

export const metadata: Metadata = {
  title: 'Terms & Compliance — VidNest',
  description: 'Platform terms, creator rights, and content compliance standards for VidNest.',
};

export default function TermsPage() {
  return (
    <InfoPageShell
      title="Terms &amp; Compliance"
      subtitle="Last updated: December 2026"
      breadcrumbLabel="Terms & Compliance"
    >
      <p>
        By accessing VidNest, you agree to use the platform for lawful personal viewing and
        respect the intellectual property of every creator featured in our catalog.
      </p>
      <h2 className="text-[17px] font-bold text-[#1a1a1a] pt-2">
        Creator Ownership &amp; Protection
      </h2>
      <p>
        All films, photography stills, and audio recordings remain the property of their
        respective creators. Re-uploading or redistributing catalog media without written
        permission is prohibited.
      </p>
      <h2 className="text-[17px] font-bold text-[#1a1a1a] pt-2">
        Community &amp; Safety Standards
      </h2>
      <p>
        VidNest maintains a clean, welcoming environment for general audiences. Submissions
        must be original, properly credited, and free from harmful or infringing material.
      </p>
    </InfoPageShell>
  );
}
