import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import {
  verifyAdminCredentials,
  createAdminToken,
} from '@/lib/admin-auth.ts';

const loginSchema = z.object({
  email: z.string().trim().max(160).optional().default(''),
  password: z.string().min(1, 'Password is required').max(128),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Email and password are required.' },
        { status: 400 }
      );
    }

    const valid = await verifyAdminCredentials(
      parsed.data.email,
      parsed.data.password
    );
    if (!valid) {
      return NextResponse.json(
        { error: 'Invalid admin email or password.' },
        { status: 401 }
      );
    }

    const session = await createAdminToken(parsed.data.email);
    return NextResponse.json({
      token: session.token,
      expiresAt: session.expiresAt,
      adminEmail: session.adminEmail,
    });
  } catch {
    return NextResponse.json({ error: 'Unable to sign in.' }, { status: 500 });
  }
}
