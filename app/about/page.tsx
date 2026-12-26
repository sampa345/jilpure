import type { Metadata } from 'next';
import Link from 'next/link';
import { InfoPageShell } from '@/components/info-page-shell';

export const metadata: Metadata = {
  title: 'About Us — VidNest',
  description: 'Learn about VidNest and our mission to curate clean, high-definition independent videos.',
};

export default function AboutPage() {
  return (
    <InfoPageShell
      title="About VidNest"
      subtitle="A fast, uncluttered video discovery portal built around independent cinematography, culinary craft, music, and outdoor stories."
      breadcrumbLabel="About us"
    >
      <p>
        VidNest brings together short films, travel diaries, practical filmmaking tutorials,
        and live acoustic recordings inside a calm, structured browsing experience. Instead of
        endless algorithmic noise, every title is carefully grouped into clear categories,
        searchable tags, and transparent viewer ratings.
      </p>
      <h2 className="text-[18px] font-bold text-[#1a1a1a] pt-2">
        What makes VidNest different
      </h2>
      <ul className="list-disc pl-5 space-y-2">
        <li>Fast 5-column discovery grids that show duration, HD quality, views, and ratings at a glance.</li>
        <li>A distraction-free HD watch page with keyboard shortcuts, quality selectors, and instant bookmarking.</li>
        <li>Complete topic organization across categories, A–Z tags, and creator profiles.</li>
        <li>Respect for viewer privacy: your watch history and saved library stay locally in your browser.</li>
      </ul>
      <p className="pt-2">
        Interested in featuring your work? Visit our{' '}
        <Link href="/work-with-us" className="text-[#b87b07] font-semibold hover:underline">
          Work with us
        </Link>{' '}
        page or reach out through{' '}
        <Link href="/contact" className="text-[#b87b07] font-semibold hover:underline">
          Contact us
        </Link>
        .
      </p>
    </InfoPageShell>
  );
}
