import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import type { User as SupabaseUser } from "@supabase/supabase-js";
import { useRouter } from "@tanstack/react-router";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";

export type AccountIdentity = {
  id: string;
  name: string;
  email: string;
  initials: string;
  role?: string;
};

type AuthContextValue = {
  user: AccountIdentity | null;
  loading: boolean;
};

const AuthContext = createContext<AuthContextValue | null>(null);

function identityFromAuthUser(authUser: SupabaseUser): AccountIdentity {
  const metadataName = authUser.user_metadata?.["display_name"];
  const fallbackName = authUser.email?.split("@")[0] ?? "Workspace member";
  const name = typeof metadataName === "string" && metadataName.trim() ? metadataName.trim() : fallbackName;
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");

  return { id: authUser.id, name, email: authUser.email ?? "", initials: initials || "RC" };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [user, setUser] = useState<AccountIdentity | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;

    if (!isSupabaseConfigured || !supabase) {
      // Fallback when Supabase is not configured
      try {
        const localUser = localStorage.getItem("authUser");
        if (localUser) {
          setUser(JSON.parse(localUser));
        } else {
          // Default demo user for local preview
          setUser({
            id: "local-user-1",
            name: "Harshith S.",
            email: "harshithsurugu74@gmail.com",
            initials: "HS",
            role: "admin",
          });
        }
      } catch {
        setUser({
          id: "local-user-1",
          name: "Harshith S.",
          email: "harshithsurugu74@gmail.com",
          initials: "HS",
          role: "admin",
        });
      }
      setLoading(false);
      return;
    }

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setLoading(false);
      const authUser = session?.user;

      if (!authUser) {
        setUser(null);
      } else {
        const fallbackIdentity = identityFromAuthUser(authUser);
        setUser(fallbackIdentity);
        void Promise.resolve().then(async () => {
          const { data, error } = await supabase
            .from("profiles")
            .select("display_name, role")
            .eq("id", authUser.id)
            .maybeSingle();

          if (!active || error) return;
          setUser((current) => {
            if (current?.id !== authUser.id) return current;
            return {
              ...current,
              name: data?.display_name?.trim() ? data.display_name : current.name,
              role: data?.role ?? current.role,
            };
          });
        });
      }

      if (_event === "SIGNED_IN" || _event === "SIGNED_OUT" || _event === "USER_UPDATED") {
        void router.invalidate();
      }
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [router]);

  return <AuthContext.Provider value={{ user, loading }}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used within AuthProvider");
  return context;
}
