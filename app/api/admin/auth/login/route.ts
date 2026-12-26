import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import {
  getAuthMode,
  signInWithSupabaseAuth,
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

    const normalizedEmail = parsed.data.email.trim().toLowerCase();

    if (getAuthMode() === 'supabase') {
      if (!normalizedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
        return NextResponse.json(
          { error: 'Please enter a valid email address.' },
          { status: 400 }
        );
      }

      const result = await signInWithSupabaseAuth(
        normalizedEmail,
        parsed.data.password
      );
      if (!result.ok) {
        return NextResponse.json(
          { error: result.error },
          { status: result.status }
        );
      }

      return NextResponse.json({
        token: result.token,
        expiresAt: result.expiresAt,
        adminEmail: result.adminEmail,
        authMode: result.authMode,
      });
    }

    // Local preview fallback when Supabase env vars are not configured yet
    const valid = await verifyAdminCredentials(
      normalizedEmail,
      parsed.data.password
    );
    if (!valid) {
      return NextResponse.json(
        { error: 'Invalid admin email or password.' },
        { status: 401 }
      );
    }

    const session = await createAdminToken(normalizedEmail);
    return NextResponse.json({
      token: session.token,
      expiresAt: session.expiresAt,
      adminEmail: session.adminEmail,
      authMode: session.authMode,
    });
  } catch {
    return NextResponse.json({ error: 'Unable to sign in.' }, { status: 500 });
  }
}
