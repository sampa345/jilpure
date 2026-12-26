import type { Metadata } from 'next';
import { TagsDirectory } from '@/components/tags-directory';

export const metadata: Metadata = {
  title: 'All Tags — VidNest',
  description: 'Explore every topic tag across VidNest.',
};

export default function TagsPage() {
  return <TagsDirectory />;
}
