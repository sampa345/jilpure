import type { Metadata } from 'next';
import { CategoriesDirectory } from '@/components/categories-directory';

export const metadata: Metadata = {
  title: 'Categories — VidNest',
  description: 'Browse all curated video categories on VidNest.',
};

export default function CategoriesPage() {
  return <CategoriesDirectory />;
}
