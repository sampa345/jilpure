import type { Metadata } from 'next';
import { InfoPageShell } from '@/components/info-page-shell';
import { CREATORS } from '@/lib/videos';

export const metadata: Metadata = {
  title: 'Our Authors — VidNest',
  description: 'Meet the directors, writers, and editors behind VidNest.',
};

export default function AuthorsPage() {
  return (
    <InfoPageShell
      title="Our Authors &amp; Contributors"
      subtitle="Every film and editorial note on VidNest is created and reviewed by independent filmmakers and subject specialists."
      breadcrumbLabel="Our Authors"
    >
      <div className="space-y-4">
        {CREATORS.map((author) => (
          <div
            key={author.slug}
            className="flex items-start gap-4 p-4 bg-[#f8f8f8] border border-[#e6e6e6] rounded-[4px]"
          >
            <div
              className="w-11 h-11 rounded-full flex items-center justify-center text-white text-[14px] font-bold shrink-0"
              style={{ backgroundColor: author.avatarBg }}
            >
              {author.initials}
            </div>
            <div>
              <h2 className="text-[16px] font-bold text-[#1a1a1a]">
                {author.name}
              </h2>
              <p className="text-[12.5px] font-semibold text-[#b87b07] mb-1">
                {author.role} · {author.location}
              </p>
              <p className="text-[13.5px] text-[#444]">{author.bio}</p>
            </div>
          </div>
        ))}
      </div>
    </InfoPageShell>
  );
}
