import type { Metadata } from 'next';
import { InfoPageShell } from '@/components/info-page-shell';
import { ContactForm } from '@/components/contact-form';

export const metadata: Metadata = {
  title: 'Contact Us — VidNest',
  description: 'Get in touch with the VidNest editorial and support team.',
};

export default function ContactPage() {
  return (
    <InfoPageShell
      title="Contact Us"
      subtitle="Questions about the platform, creator submissions, or sponsorships? Send our team a note below."
      breadcrumbLabel="Contact us"
    >
      <ContactForm defaultTopic="General Inquiry" submitLabel="Send message" />
    </InfoPageShell>
  );
}
