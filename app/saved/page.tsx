import type { Metadata } from 'next';
import { SavedLibraryClient } from '@/components/saved-library-client';

export const metadata: Metadata = {
  title: 'Saved & Watch History — VidNest',
  description: 'Your saved videos and recent watch history on VidNest.',
};

export default function SavedPage() {
  return <SavedLibraryClient />;
}
