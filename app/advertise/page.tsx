import type { Metadata } from 'next';
import { InfoPageShell } from '@/components/info-page-shell';
import { ContactForm } from '@/components/contact-form';

export const metadata: Metadata = {
  title: 'Advertise — VidNest',
  description: 'Sponsor curated video collections or partner with VidNest creators.',
};

export default function AdvertisePage() {
  return (
    <InfoPageShell
      title="Advertise on VidNest"
      subtitle="Connect with filmmakers, travelers, musicians, and food enthusiasts through respectful, high-relevance sponsorships."
      breadcrumbLabel="Advertise"
    >
      <p>
        We avoid intrusive pop-ups and auto-playing banners. Instead, sponsors collaborate
        with VidNest on category showcases, creator equipment spotlights, and featured
        documentary series.
      </p>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 py-2">
        <div className="p-4 bg-[#f7f7f7] border border-[#e6e6e6] rounded-[4px]">
          <h3 className="text-[14px] font-bold text-[#1a1a1a] mb-1">
            Category Sponsorship
          </h3>
          <p className="text-[13px] text-[#555]">
            Sponsor dedicated collections like Filmmaking, Street Food, or Travel Films.
          </p>
        </div>
        <div className="p-4 bg-[#f7f7f7] border border-[#e6e6e6] rounded-[4px]">
          <h3 className="text-[14px] font-bold text-[#1a1a1a] mb-1">
            Featured Channel Slot
          </h3>
          <p className="text-[13px] text-[#555]">
            Highlight your video network in the Featured Channels directory below the main grid.
          </p>
        </div>
        <div className="p-4 bg-[#f7f7f7] border border-[#e6e6e6] rounded-[4px]">
          <h3 className="text-[14px] font-bold text-[#1a1a1a] mb-1">
            Original Series
          </h3>
          <p className="text-[13px] text-[#555]">
            Co-produce documentary episodes with our roster of independent directors.
          </p>
        </div>
      </div>
      <ContactForm defaultTopic="Advertising" submitLabel="Request media kit" />
    </InfoPageShell>
  );
}
