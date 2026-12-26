import Link from 'next/link';
import { ChevronRight } from 'lucide-react';

interface InfoPageShellProps {
  title: string;
  subtitle?: string;
  breadcrumbLabel: string;
  children: React.ReactNode;
}

const SIDEBAR_LINKS = [
  { label: 'About us', href: '/about' },
  { label: 'Our Authors', href: '/authors' },
  { label: 'Advertise', href: '/advertise' },
  { label: 'Work with us', href: '/work-with-us' },
  { label: 'Privacy Policy', href: '/privacy' },
  { label: 'Terms & Compliance', href: '/terms' },
  { label: 'Contact us', href: '/contact' },
];

export function InfoPageShell({
  title,
  subtitle,
  breadcrumbLabel,
  children,
}: InfoPageShellProps) {
  return (
    <div className="max-w-[1440px] mx-auto px-4 lg:px-6 pt-5 pb-12">
      <nav
        aria-label="Breadcrumb"
        className="flex items-center gap-1.5 text-[12.5px] text-[#666666] mb-4"
      >
        <Link href="/" className="hover:text-[#b87b07]">
          Home
        </Link>
        <ChevronRight className="w-3.5 h-3.5 text-[#999]" />
        <span className="text-[#1a1a1a] font-medium">{breadcrumbLabel}</span>
      </nav>

      <div className="flex flex-col lg:flex-row items-start gap-8">
        <aside className="w-full lg:w-[220px] shrink-0 lg:border-r lg:border-[#ececec] lg:pr-5">
          <h2 className="text-[13px] font-bold text-[#1a1a1a] mb-2.5">
            Information &amp; Support
          </h2>
          <ul className="flex flex-wrap lg:flex-col gap-1.5 lg:gap-0.5">
            {SIDEBAR_LINKS.map((item) => {
              const active = item.label.toLowerCase() === breadcrumbLabel.toLowerCase();
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className={`block px-2.5 py-1.5 text-[13px] rounded-[3px] transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-[#fdf6e7] text-[#b87b07] font-semibold'
                        : 'text-[#444] hover:text-[#b87b07] hover:bg-[#f7f7f7]'
                    }`}
                  >
                    {item.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </aside>

        <article className="flex-1 min-w-0 max-w-[820px]">
          <h1 className="text-[26px] font-bold tracking-tight text-[#1a1a1a] mb-2">
            {title}
          </h1>
          {subtitle && (
            <p className="text-[15px] text-[#555555] leading-relaxed mb-6 pb-5 border-b border-[#ececec]">
              {subtitle}
            </p>
          )}
          <div className="space-y-5 text-[14.5px] leading-[1.7] text-[#333333]">
            {children}
          </div>
        </article>
      </div>
    </div>
  );
}
