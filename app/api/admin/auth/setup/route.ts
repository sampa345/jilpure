import { NextResponse } from 'next/server';

export async function POST() {
  return NextResponse.json(
    {
      error:
        'Local admin setup is disabled. Admin Studio now uses Firebase Google Sign-In with ADMIN_EMAIL allowlist.',
    },
    { status: 410 }
  );
}
