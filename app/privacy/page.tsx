import type { Metadata } from 'next';
import { InfoPageShell } from '@/components/info-page-shell';

export const metadata: Metadata = {
  title: 'Privacy Policy — VidNest',
  description: 'How VidNest handles browsing preferences, watch history, and contact inquiries.',
};

export default function PrivacyPage() {
  return (
    <InfoPageShell
      title="Privacy Policy"
      subtitle="Last updated: December 2026"
      breadcrumbLabel="Privacy Policy"
    >
      <p>
        VidNest is designed to keep your viewing experience fast and private. We do not sell
        personal data or require account creation to watch, search, or organize videos.
      </p>
      <h2 className="text-[17px] font-bold text-[#1a1a1a] pt-2">
        Local Browser Storage
      </h2>
      <p>
        Your saved Watch Later bookmarks, watch history, and like/dislike selections are
        stored exclusively inside your browser&rsquo;s localStorage. You can clear your
        watch history anytime from the Saved &amp; History page.
      </p>
      <h2 className="text-[17px] font-bold text-[#1a1a1a] pt-2">
        Contact &amp; Inquiries
      </h2>
      <p>
        Information you submit via the Contact or Work with us forms is used solely to
        respond to your request and is never shared with third-party data brokers.
      </p>
    </InfoPageShell>
  );
}
