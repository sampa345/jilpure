import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import {
  setupInitialAdminCredentials,
  createAdminToken,
} from '@/lib/admin-auth.ts';

const setupSchema = z.object({
  email: z.string().trim().email('Please enter a valid admin email').max(160),
  password: z.string().min(8, 'Password must be at least 8 characters').max(128),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = setupSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Invalid admin credentials' },
        { status: 400 }
      );
    }

    const result = await setupInitialAdminCredentials(
      parsed.data.email,
      parsed.data.password
    );
    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: 409 });
    }

    const session = await createAdminToken(parsed.data.email);
    return NextResponse.json({
      token: session.token,
      expiresAt: session.expiresAt,
      adminEmail: session.adminEmail,
    });
  } catch {
    return NextResponse.json(
      { error: 'Unable to complete admin setup.' },
      { status: 500 }
    );
  }
}
