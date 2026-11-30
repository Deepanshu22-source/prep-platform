"use client";

import React, { createContext, useContext, useState, useEffect } from "react";
import { createClient } from "@/utils/supabase/client";
import { User } from "@supabase/supabase-js";

type UserContextType = {
  targetExam: string;
  setTargetExam: (exam: string) => void;
  user: User | null;
  loading: boolean;
};

const UserContext = createContext<UserContextType | undefined>(undefined);

export function UserProvider({ children }: { children: React.ReactNode }) {
  // Always initialize with a consistent default across SSR and initial client hydration to prevent React hydration mismatch
  const [targetExam, setTargetExamState] = useState<string>("CBSE Class 12th Board (Science)");
  
  // Hydrate from localStorage or URL query safely after initial mount
  useEffect(() => {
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

    // Failsafe timer: Guarantee loading state resolves within 600ms on all networks / devices
    const timer = setTimeout(() => {
      if (mounted) {
        setLoading(false);
      }
    }, 600);

    // 1. Get initial session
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

    // 2. Listen for auth changes (login/logout)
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

  return (
    <UserContext.Provider value={{ targetExam, setTargetExam, user, loading }}>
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
