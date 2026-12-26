import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { verifyAdminPassword, createAdminToken } from '@/lib/admin-auth.ts';

const loginSchema = z.object({
  password: z.string().min(1, 'Password is required').max(128),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Password is required.' }, { status: 400 });
    }

    const valid = await verifyAdminPassword(parsed.data.password);
    if (!valid) {
      return NextResponse.json({ error: 'Invalid admin password.' }, { status: 401 });
    }

    const session = await createAdminToken();
    return NextResponse.json({ token: session.token, expiresAt: session.expiresAt });
  } catch {
    return NextResponse.json({ error: 'Unable to sign in.' }, { status: 500 });
  }
}
