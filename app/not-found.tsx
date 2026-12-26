import Link from 'next/link';
import { Film } from 'lucide-react';

export default function NotFound() {
  return (
    <div className="max-w-[600px] mx-auto px-4 py-20 text-center">
      <div className="w-14 h-14 rounded-full bg-[#fdf6e7] text-[#b87b07] flex items-center justify-center mx-auto mb-4">
        <Film className="w-7 h-7" />
      </div>
      <h1 className="text-[28px] font-bold text-[#1a1a1a] mb-2">
        Page not found
      </h1>
      <p className="text-[14px] text-[#555555] mb-6">
        The video or page you requested could not be found. Explore the newest releases or head back to the home page.
      </p>
      <div className="flex items-center justify-center gap-3">
        <Link
          href="/"
          className="px-5 py-2.5 text-[13.5px] font-semibold bg-[#b87b07] hover:bg-[#966305] text-white rounded-[3px] transition-colors"
        >
          Back to Home
        </Link>
        <Link
          href="/categories"
          className="px-5 py-2.5 text-[13.5px] font-semibold bg-[#efefef] hover:bg-[#e2e2e2] text-[#262626] rounded-[3px] transition-colors"
        >
          Browse Categories
        </Link>
      </div>
    </div>
  );
}
