'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { useRouter, usePathname } from 'next/navigation';
import {
  Search,
  ChevronDown,
  Menu,
  X,
  Play,
  Bookmark,
  Flame,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';

const SUPPORT_LINKS = [
  { label: 'Admin Panel', href: '/admin' },
  { label: 'About us', href: '/about' },
  { label: 'Our Authors', href: '/authors' },
  { label: 'Saved & History', href: '/saved' },
  { label: 'Work with us', href: '/work-with-us' },
  { label: 'Advertise', href: '/advertise' },
  { label: 'Privacy Policy', href: '/privacy' },
  { label: 'Terms & Compliance', href: '/terms' },
  { label: 'Contact us', href: '/contact' },
];

export function SiteHeader() {
  const router = useRouter();
  const pathname = usePathname();
  const [query, setQuery] = useState('');
  const [supportOpenPath, setSupportOpenPath] = useState<string | null>(null);
  const [mobileOpenPath, setMobileOpenPath] = useState<string | null>(null);
  const supportOpen = supportOpenPath === pathname;
  const mobileOpen = mobileOpenPath === pathname;
  const supportRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (supportRef.current && !supportRef.current.contains(e.target as Node)) {
        setSupportOpenPath(null);
      }
    }
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = query.trim();
    if (trimmed) {
      router.push(`/search?q=${encodeURIComponent(trimmed)}`);
    } else {
      router.push('/search');
    }
  }

  const navItems: Array<{
    label: string;
    href: string;
    icon?: typeof Flame;
    flag?: string;
  }> = [
    { label: 'Home', href: '/' },
    { label: 'Categories', href: '/categories' },
    { label: 'Tags', href: '/tags' },
    { label: 'Trending', href: '/trending', icon: Flame },
    { label: 'Sri Lanka', href: '/sri-lanka', flag: '🇱🇰' },
    { label: 'India', href: '/india', flag: '🇮🇳' },
  ];

  return (
    <header className="w-full bg-white sticky top-0 z-40 shadow-[0_1px_3px_rgba(0,0,0,0.06)]">
      {/* Row 1: Brand + Search Bar */}
      <div className="max-w-[1440px] mx-auto px-4 lg:px-6 h-[64px] flex items-center justify-between gap-4">
        {/* Zone 1: Single-line Brand Wordmark */}
        <Link
          href="/"
          className="flex items-center gap-2.5 whitespace-nowrap shrink-0 group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#b87b07] rounded-sm"
        >
          <span className="w-8 h-8 rounded-md bg-[#303030] flex items-center justify-center shrink-0 transition-colors group-hover:bg-[#b87b07]">
            <Play className="w-4 h-4 text-white fill-white ml-0.5" />
          </span>
          <span className="text-[20px] font-bold tracking-tight text-[#1a1a1a] font-[var(--font-plus-jakarta)]">
            VidNest
          </span>
        </Link>

        {/* Zone 2: Wide Search Input + Amber Button */}
        <form
          onSubmit={handleSearch}
          className="hidden sm:flex flex-1 max-w-[540px] mx-auto items-center"
          role="search"
        >
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search videos, topics, creators..."
            aria-label="Search videos"
            className="w-full h-[38px] px-3.5 text-[14px] bg-white border border-[#d6d6d6] border-r-0 rounded-l-[4px] text-[#1a1a1a] placeholder:text-[#7a7a7a] focus:outline-none focus:border-[#b87b07] transition-colors"
          />
          <button
            type="submit"
            aria-label="Submit search"
            className="h-[38px] w-[54px] shrink-0 bg-[#b87b07] hover:bg-[#966305] text-white flex items-center justify-center rounded-r-[4px] transition-colors cursor-pointer"
          >
            <Search className="w-4 h-4" />
          </button>
        </form>

        {/* Zone 3: Primary Action (Saved Library / Mobile Menu) */}
        <div className="flex items-center gap-2 shrink-0">
          <Link
            href="/saved"
            className="hidden md:inline-flex items-center gap-1.5 px-3.5 py-2 text-[13px] font-medium text-[#303030] hover:text-[#b87b07] transition-colors whitespace-nowrap shrink-0"
          >
            <Bookmark className="w-4 h-4" />
            Saved
          </Link>
          <button
            type="button"
            onClick={() =>
              setMobileOpenPath((prev) => (prev === pathname ? null : pathname))
            }
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="md:hidden inline-flex items-center justify-center w-10 h-10 rounded-md text-[#303030] hover:bg-[#f2f2f2] transition-colors"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Row 2: Dark Charcoal Navigation Bar */}
      <nav
        aria-label="Primary navigation"
        className="w-full bg-[#303030] text-white hidden md:block"
      >
        <div className="max-w-[1440px] mx-auto px-4 lg:px-6 h-[42px] flex items-center gap-1">
          {navItems.map((item) => {
            const isActive =
              item.href === '/'
                ? pathname === '/'
                : pathname.startsWith(item.href);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`h-full px-4 inline-flex items-center gap-1.5 text-[13.5px] font-medium whitespace-nowrap shrink-0 transition-colors border-b-2 ${
                  isActive
                    ? 'border-[#b87b07] bg-[#3d3d3d] text-white'
                    : 'border-transparent text-[#f0f0f0] hover:bg-[#404040] hover:text-white'
                }`}
              >
                {item.flag && (
                  <span aria-hidden="true" className="text-[15px] leading-none">
                    {item.flag}
                  </span>
                )}
                {item.label}
                {Icon && <Icon className="w-3.5 h-3.5 text-[#d99d2b]" />}
              </Link>
            );
          })}

          {/* Support Dropdown */}
          <div className="relative h-full" ref={supportRef}>
            <button
              type="button"
              onClick={() =>
                setSupportOpenPath((prev) => (prev === pathname ? null : pathname))
              }
              aria-expanded={supportOpen}
              className="h-full px-4 inline-flex items-center gap-1 text-[13.5px] font-medium text-[#f0f0f0] hover:bg-[#404040] hover:text-white whitespace-nowrap shrink-0 transition-colors cursor-pointer"
            >
              Support
              <ChevronDown
                className={`w-3.5 h-3.5 transition-transform duration-150 ${
                  supportOpen ? 'rotate-180' : ''
                }`}
              />
            </button>

            <AnimatePresence>
              {supportOpen && (
                <motion.div
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 4 }}
                  transition={{ duration: 0.14 }}
                  className="absolute left-0 top-full w-52 bg-[#2b2b2b] border border-[#444] shadow-lg rounded-b-sm py-1 z-50"
                >
                  {SUPPORT_LINKS.map((link) => (
                    <Link
                      key={link.href}
                      href={link.href}
                      className="block px-4 py-2 text-[13px] text-[#ededed] hover:bg-[#b87b07] hover:text-white transition-colors whitespace-nowrap"
                    >
                      {link.label}
                    </Link>
                  ))}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </nav>

      {/* Mobile Expandable Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.16 }}
            className="md:hidden bg-[#303030] text-white border-t border-[#444] px-4 py-4 space-y-4"
          >
            <form onSubmit={handleSearch} className="flex items-center">
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search videos..."
                aria-label="Search videos"
                className="flex-1 h-10 px-3 text-[14px] bg-white text-[#1a1a1a] rounded-l-[4px] focus:outline-none"
              />
              <button
                type="submit"
                aria-label="Submit search"
                className="h-10 w-12 bg-[#b87b07] text-white flex items-center justify-center rounded-r-[4px]"
              >
                <Search className="w-4 h-4" />
              </button>
            </form>

            <div className="grid grid-cols-2 gap-1">
              {navItems.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className="px-3 py-2.5 text-[14px] font-medium rounded-sm hover:bg-[#404040] flex items-center gap-2"
                >
                  {item.flag && (
                    <span aria-hidden="true" className="text-[15px] leading-none">
                      {item.flag}
                    </span>
                  )}
                  {item.label}
                </Link>
              ))}
              <Link
                href="/saved"
                className="px-3 py-2.5 text-[14px] font-medium rounded-sm hover:bg-[#404040] flex items-center gap-2"
              >
                <Bookmark className="w-4 h-4 text-[#d99d2b]" />
                Saved
              </Link>
            </div>

            <div className="pt-3 border-t border-[#444]">
              <p className="text-[12px] text-[#a3a3a3] mb-2 px-3">Support</p>
              <div className="grid grid-cols-2 gap-1">
                {SUPPORT_LINKS.filter((l) => l.href !== '/saved').map((link) => (
                  <Link
                    key={link.href}
                    href={link.href}
                    className="px-3 py-2 text-[13px] text-[#e5e5e5] rounded-sm hover:bg-[#404040]"
                  >
                    {link.label}
                  </Link>
                ))}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
