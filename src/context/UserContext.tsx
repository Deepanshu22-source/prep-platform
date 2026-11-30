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

export function UserProvider({ children }: { children: React.ReactNode }) {
  const [targetExam, setTargetExamState] = useState<string>("CBSE Class 12th Board (Science)");
  const [guestId, setGuestId] = useState<string>("");

  useEffect(() => {
    setGuestId(getOrCreateGuestUuid());
    try {
      const urlParams = new URLSearchParams(window.location.search);
      const urlExam = urlParams.get("exam");
      if (urlExam) {
        const decoded = decodeURIComponent(urlExam).replace(/_/g, " ").trim();
        if (decoded && decoded !== targetExam) {
          setTargetExamState(decoded);
          localStorage.setItem("targetExam", decoded);
          return;
        }
      }
      const saved = localStorage.getItem("targetExam");
      if (saved && saved !== targetExam) {
        setTargetExamState(saved);
      }
    } catch {}
  }, []);

  const setTargetExam = (exam: string) => {
    setTargetExamState(exam);
    if (typeof window !== "undefined") {
      localStorage.setItem("targetExam", exam);
    }
  };

  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  const supabase = React.useMemo(() => createClient(), []);

  useEffect(() => {
    let mounted = true;

    const timer = setTimeout(() => {
      if (mounted) {
        setLoading(false);
      }
    }, 600);

    const getSession = async () => {
      try {
        const { data: { session } } = await supabase.auth.getSession();
        if (mounted) {
          setUser(session?.user ?? null);
        }
      } catch (e) {
        console.warn("Auth session fetch error:", e);
      } finally {
        if (mounted) {
          clearTimeout(timer);
          setLoading(false);
        }
      }
    };
    getSession();

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (mounted) {
        setUser(session?.user ?? null);
        clearTimeout(timer);
        setLoading(false);
      }
    });

    return () => {
      mounted = false;
      clearTimeout(timer);
      subscription.unsubscribe();
    };
  }, [supabase]);

  const activeUserId = user?.id || guestId;

  return (
    <UserContext.Provider value={{ targetExam, setTargetExam, user, activeUserId, loading }}>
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
