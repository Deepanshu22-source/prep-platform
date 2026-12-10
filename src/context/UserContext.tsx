"use client";

import React, { createContext, useContext, useState, useEffect } from "react";
import { createClient } from "@/utils/supabase/client";
import { User } from "@supabase/supabase-js";

type UserContextType = {
  targetExam: string;
  setTargetExam: (exam: string) => void;
  user: User | null;
  activeUserId: string;
  loading: boolean;
};

const UserContext = createContext<UserContextType | undefined>(undefined);

function getOrCreateGuestUuid(): string {
  if (typeof window === "undefined") return "";
  try {
    const existing = localStorage.getItem("pp_guest_uid");
    if (existing && /^[0-9a-f-]{36}$/i.test(existing)) return existing;
    const generated =
      typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? crypto.randomUUID()
        : "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
            const r = (Math.random() * 16) | 0;
            const v = c === "x" ? r : (r & 0x3) | 0x8;
            return v.toString(16);
          });
    localStorage.setItem("pp_guest_uid", generated);
    return generated;
  } catch {
    return "00000000-0000-4000-8000-000000000001";
  }
}

function hasStoredSupabaseAuthToken(): boolean {
  if (typeof window === "undefined") return false;
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith("sb-") && k.endsWith("-auth-token")) {
        return true;
      }
    }
    return /\bsb-[a-z0-9_-]+-auth-token/i.test(document.cookie || "");
  } catch {
    return true;
  }
}

export function UserProvider({ children }: { children: React.ReactNode }) {
  const [targetExam, setTargetExamState] = useState<string>("SSC CGL (Tier 1)");
  const [guestId, setGuestId] = useState<string>("");
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  const supabase = React.useMemo(() => createClient(), []);

  useEffect(() => {
    let mounted = true;

    // Batch guestId + targetExam + 0ms guest auth resolution in a single synchronous pass (eliminates double-fetch waterfall!)
    const resolvedGuest = getOrCreateGuestUuid();
    let resolvedExam = "SSC CGL (Tier 1)";
    try {
      const urlParams = new URLSearchParams(window.location.search);
      const urlExam = urlParams.get("exam");
      if (urlExam) {
        const decoded = decodeURIComponent(urlExam).replace(/_/g, " ").trim();
        if (decoded) {
          resolvedExam = decoded;
          localStorage.setItem("targetExam", decoded);
        }
      } else {
        const saved = localStorage.getItem("targetExam");
        if (saved) resolvedExam = saved;
      }
    } catch {}

    const mayHaveSession = hasStoredSupabaseAuthToken();
    setGuestId(resolvedGuest);
    setTargetExamState(resolvedExam);

    if (!mayHaveSession) {
      // Guest user: 0ms auth resolution — do not block Dashboard/Library for 600ms!
      setLoading(false);
    }

    const timer = mayHaveSession
      ? setTimeout(() => {
          if (mounted) setLoading(false);
        }, 450)
      : null;

    if (mayHaveSession) {
      supabase.auth
        .getSession()
        .then(({ data: { session } }) => {
          if (mounted) {
            setUser(session?.user ?? null);
          }
        })
        .catch(() => {})
        .finally(() => {
          if (mounted) {
            if (timer) clearTimeout(timer);
            setLoading(false);
          }
        });
    }

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (mounted) {
        setUser(session?.user ?? null);
        if (timer) clearTimeout(timer);
        setLoading(false);
      }
    });

    return () => {
      mounted = false;
      if (timer) clearTimeout(timer);
      subscription.unsubscribe();
    };
  }, [supabase]);

  const setTargetExam = (exam: string) => {
    setTargetExamState(exam);
    if (typeof window !== "undefined") {
      try {
        localStorage.setItem("targetExam", exam);
      } catch {}
    }
  };

  const activeUserId = user?.id || guestId;

  return (
    <UserContext.Provider
      value={{ targetExam, setTargetExam, user, activeUserId, loading }}
    >
      {children}
    </UserContext.Provider>
  );
}

export function useUser() {
  const context = useContext(UserContext);
  if (!context) {
    throw new Error("useUser must be used within a UserProvider");
  }
  return context;
}
