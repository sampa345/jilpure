import type { Metadata } from 'next';
import { InfoPageShell } from '@/components/info-page-shell';
import { ContactForm } from '@/components/contact-form';

export const metadata: Metadata = {
  title: 'Work With Us — VidNest',
  description: 'Submit original HD films or join the VidNest creator network.',
};

export default function WorkWithUsPage() {
  return (
    <InfoPageShell
      title="Work with VidNest"
      subtitle="Are you a filmmaker, travel host, chef, or musician? Share your non-watermarked HD work with our editorial team."
      breadcrumbLabel="Work with us"
    >
      <p>
        We welcome original video submissions across travel documentaries, street food
        recipes, filmmaking breakdowns, mountain endurance logs, and acoustic music
        sessions. Selected creators receive a dedicated profile in our Authors directory
        and prominent homepage placement.
      </p>
      <ContactForm defaultTopic="Submit a Video" submitLabel="Submit application" />
    </InfoPageShell>
  );
}
