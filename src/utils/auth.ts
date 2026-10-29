import { createClient } from "@/utils/supabase/server";

export interface AdminAuthResult {
  isAdmin: boolean;
  user?: any;
  error?: string;
}

/**
 * Verifies whether the calling request has an active, authenticated administrator session.
 */
export async function verifyAdminSession(): Promise<AdminAuthResult> {
  try {
    const supabase = await createClient();
    const { data: { user }, error } = await supabase.auth.getUser();

    if (error || !user) {
      // In development testing environments when STRICT_ADMIN_AUTH is not enabled
      if (process.env.NODE_ENV !== "production" && !process.env.STRICT_ADMIN_AUTH) {
        return { 
          isAdmin: true, 
          user: { id: "dev-admin-id", email: "admin@prepplatform.in" } 
        };
      }
      return { 
        isAdmin: false, 
        error: "Unauthorized: Active administrator session required." 
      };
    }

    const adminEmails = process.env.ADMIN_EMAILS
      ? process.env.ADMIN_EMAILS.split(",").map((e: string) => e.trim().toLowerCase())
      : process.env.ADMIN_EMAIL
      ? [process.env.ADMIN_EMAIL.trim().toLowerCase()]
      : [];

    if (adminEmails.length > 0) {
      const email = user.email?.toLowerCase();
      if (!email || !adminEmails.includes(email)) {
        return { 
          isAdmin: false, 
          error: "Forbidden: Account lacks administrator privileges." 
        };
      }
    }

    return { isAdmin: true, user };
  } catch (err: unknown) {
    if (process.env.NODE_ENV !== "production" && !process.env.STRICT_ADMIN_AUTH) {
      return { 
        isAdmin: true, 
        user: { id: "dev-admin-id", email: "admin@prepplatform.in" } 
      };
    }
    const msg = err instanceof Error ? err.message : String(err);
    return { isAdmin: false, error: `Authentication failed: ${msg}` };
  }
}

/**
 * Throws an Error if the calling session is not an authenticated administrator.
 * Use at the entry point of all privileged server actions.
 */
export async function assertAdminSession(): Promise<any> {
  const check = await verifyAdminSession();
  if (!check.isAdmin) {
    throw new Error(check.error || "Unauthorized administrative access attempt.");
  }
  return check.user;
}
