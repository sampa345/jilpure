import Link from 'next/link';
import { ShieldCheck } from 'lucide-react';

const FOOTER_LINKS = [
  { label: 'About us', href: '/about' },
  { label: 'Our Authors', href: '/authors' },
  { label: 'Advertise', href: '/advertise' },
  { label: 'Privacy Policy', href: '/privacy' },
  { label: 'Terms & Compliance', href: '/terms' },
  { label: 'Work with us', href: '/work-with-us' },
  { label: 'Contact us', href: '/contact' },
  { label: 'Admin Panel', href: '/admin' },
];

export function SiteFooter() {
  return (
    <footer className="w-full bg-[#f4f4f4] border-t border-[#e5e5e5] mt-14">
      <div className="max-w-[1440px] mx-auto px-4 py-8 text-center">
        <nav
          aria-label="Footer navigation"
          className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2.5 mb-4"
        >
          {FOOTER_LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="text-[13px] font-semibold text-[#262626] hover:text-[#b87b07] transition-colors whitespace-nowrap"
            >
              {link.label}
            </Link>
          ))}
        </nav>

        <p className="text-[12px] text-[#666666] mb-3">
          &copy; 2026 VidNest - All rights reserved.
        </p>

        <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#333333] bg-white border border-[#d4d4d4] px-2.5 py-1 rounded-[2px]">
          <ShieldCheck className="w-3.5 h-3.5 text-[#4c9a2a]" />
          <span>CREATOR PROTECTED</span>
        </div>
      </div>
    </footer>
  );
}
