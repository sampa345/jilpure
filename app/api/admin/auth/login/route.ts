import { NextResponse } from 'next/server';

export async function POST() {
  return NextResponse.json(
    {
      error:
        'Password login is disabled. Admin Studio now uses Firebase Google Sign-In.',
    },
    { status: 410 }
  );
}
