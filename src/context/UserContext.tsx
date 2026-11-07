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
  const [targetExam, setTargetExamState] = useState("SSC CGL (Tier 1)");
  
  // Hydrate from localStorage AFTER initial render to prevent SSR mismatch
  useEffect(() => {
    if (typeof window !== "undefined") {
      const saved = localStorage.getItem("targetExam");
      if (saved) {
        setTargetExamState(saved);
      }
    }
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
