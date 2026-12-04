import { createClient } from "@/utils/supabase/server";

export interface AdminAuthResult {
  isAdmin: boolean;
  user?: any;
  error?: string;
}

/**
 * Verifies whether the calling request has an active, authenticated administrator session.
 */
function getAdminEmailSet(): Set<string> {
  const raw = process.env.ADMIN_EMAILS || process.env.ADMIN_EMAIL || "";
  return new Set(
    raw
      .split(",")
      .map((email) => email.trim().toLowerCase())
      .filter(Boolean)
  );
}

export async function verifyAdminSession(): Promise<AdminAuthResult> {
  try {
    const adminEmails = getAdminEmailSet();

    // Fail closed if no admin emails are configured
    if (adminEmails.size === 0) {
      console.error("Security misconfiguration: ADMIN_EMAILS is not set.");
      return {
        isAdmin: false,
        error: "Forbidden: Administrator access is not configured.",
      };
    }

    const supabase = await createClient();
    const {
      data: { user },
      error,
    } = await supabase.auth.getUser();

    if (error || !user) {
      return {
        isAdmin: false,
        error: "Unauthorized: Active administrator session required.",
      };
    }

    const email = user.email?.trim().toLowerCase();

    // Ensure the email exists, is verified, and is in the allowlist
    if (!email || !user.email_confirmed_at || !adminEmails.has(email)) {
      return {
        isAdmin: false,
        error: "Forbidden: Account lacks administrator privileges.",
      };
    }

    return { isAdmin: true, user };
  } catch (err: unknown) {
    // Log internally, never leak raw error messages to the client
    console.error("verifyAdminSession error:", err);
    return {
      isAdmin: false,
      error: "Authentication failed.",
    };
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
