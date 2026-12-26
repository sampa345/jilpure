import type { Metadata } from 'next';
import { DM_Sans, Plus_Jakarta_Sans } from 'next/font/google';
import './globals.css';
import { SiteHeader } from '@/components/site-header';
import { SiteFooter } from '@/components/site-footer';
import { ScrollToTop } from '@/components/scroll-to-top';

const dmSans = DM_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-dm-sans',
  display: 'swap',
});

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['500', '600', '700', '800'],
  variable: '--font-plus-jakarta',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'VidNest — Curated HD Video Portal & Creator Documentaries',
  description:
    'Watch HD travel documentaries, culinary recipes, studio filmmaking guides, acoustic music sessions, and mountain adventures on VidNest.',
  openGraph: {
    title: 'VidNest — Curated HD Video Portal & Creator Documentaries',
    description:
      'Watch HD travel documentaries, culinary recipes, studio filmmaking guides, acoustic music sessions, and mountain adventures on VidNest.',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'VidNest — Curated HD Video Portal & Creator Documentaries',
    description:
      'Watch HD travel documentaries, culinary recipes, studio filmmaking guides, acoustic music sessions, and mountain adventures on VidNest.',
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={`${dmSans.variable} ${plusJakarta.variable}`}>
      <body
        suppressHydrationWarning
        className="min-h-screen flex flex-col bg-white text-[#1a1a1a] antialiased"
      >
        <SiteHeader />
        <main className="flex-1">{children}</main>
        <SiteFooter />
        <ScrollToTop />
      </body>
    </html>
  );
}
