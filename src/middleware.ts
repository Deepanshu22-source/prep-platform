import { NextResponse, type NextRequest } from 'next/server';
import { createServerClient, type CookieOptions } from '@supabase/ssr';

export async function middleware(request: NextRequest) {
  let supabaseResponse = NextResponse.next({
    request: {
      headers: request.headers,
    },
  });

  // Guard all /admin routes
  if (request.nextUrl.pathname.startsWith('/admin')) {
    const isProduction = process.env.NODE_ENV === 'production';
    const isStrict = process.env.STRICT_ADMIN_AUTH === 'true';
    const adminSecret = process.env.ADMIN_SECRET || process.env.CRON_SECRET;
    const authHeader = request.headers.get('authorization');
    const adminKeyHeader = request.headers.get('x-admin-key');

    // Programmatic admin key header (for automated jobs, CI, or test runners)
    if (adminSecret && (authHeader === `Bearer ${adminSecret}` || adminKeyHeader === adminSecret)) {
      return supabaseResponse;
    }

    // In local non-production environments when STRICT_ADMIN_AUTH is not explicitly enabled,
    // allow developers and local test runners direct access.
    if (!isProduction && !isStrict) {
      return supabaseResponse;
    }

    // Verify session using Supabase SSR cookies
    const supabase = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      {
        cookies: {
          get(name: string) {
            return request.cookies.get(name)?.value;
          },
          set(name: string, value: string, options: CookieOptions) {
            request.cookies.set({ name, value, ...options });
            supabaseResponse = NextResponse.next({
              request: {
                headers: request.headers,
              },
            });
            supabaseResponse.cookies.set({ name, value, ...options });
          },
          remove(name: string, options: CookieOptions) {
            request.cookies.set({ name, value: '', ...options });
            supabaseResponse = NextResponse.next({
              request: {
                headers: request.headers,
              },
            });
            supabaseResponse.cookies.set({ name, value: '', ...options });
          },
        },
      }
    );

    const { data: { user } } = await supabase.auth.getUser();

    // If no active session, redirect to login
    if (!user) {
      const url = request.nextUrl.clone();
      url.pathname = '/login';
      url.searchParams.set('redirect', request.nextUrl.pathname);
      return NextResponse.redirect(url);
    }

    // Strict admin email whitelist (never fall back to empty list in production)
    const adminEmails = process.env.ADMIN_EMAILS
      ? process.env.ADMIN_EMAILS.split(',').map((e: string) => e.trim().toLowerCase()).filter(Boolean)
      : process.env.ADMIN_EMAIL
      ? [process.env.ADMIN_EMAIL.trim().toLowerCase()]
      : ['deepanshu22025@gmail.com'];

    const email = user.email?.toLowerCase();
    if (!email || !adminEmails.includes(email)) {
      const url = request.nextUrl.clone();
      url.pathname = '/dashboard';
      url.searchParams.set('error', 'unauthorized_admin');
      return NextResponse.redirect(url);
    }
  }

  return supabaseResponse;
}

export const config = {
  matcher: [
    '/admin/:path*'
  ],
};
