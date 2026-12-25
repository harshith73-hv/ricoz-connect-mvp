import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import type { User as SupabaseUser } from "@supabase/supabase-js";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";

export type AuthIdentity = {
  id: string;
  email: string;
  name: string;
  initials: string;
  role: "admin" | "member";
};

type AuthContextValue = {
  user: AuthIdentity | null;
  loading: boolean;
  setLocalUser: (user: AuthIdentity | null) => void;
};

const AuthContext = createContext<AuthContextValue | null>(null);

function makeInitials(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return "U";
  if (parts.length === 1) return (parts[0] ?? "U").slice(0, 2).toUpperCase();
  return `${parts[0]?.[0] ?? ""}${parts[parts.length - 1]?.[0] ?? ""}`.toUpperCase();
}

function identityFromAuthUser(authUser: SupabaseUser): AuthIdentity {
  const email = authUser.email ?? "";
  const rawName =
    (typeof authUser.user_metadata?.["display_name"] === "string" &&
      authUser.user_metadata["display_name"]) ||
    (typeof authUser.user_metadata?.["full_name"] === "string" &&
      authUser.user_metadata["full_name"]) ||
    email.split("@")[0] ||
    "User";

  const role =
    authUser.user_metadata?.["role"] === "admin" ? "admin" : "member";

  return {
    id: authUser.id,
    email,
    name: rawName,
    initials: makeInitials(rawName),
    role,
  };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthIdentity | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    let active = true;
    const client = supabase;

    const loadProfile = (authUser: SupabaseUser | null) => {
      if (!authUser) {
        if (active) setUser(null);
        return;
      }

      const fallbackIdentity = identityFromAuthUser(authUser);
      if (active) setUser(fallbackIdentity);

      if (!client) return;

      void Promise.resolve().then(async () => {
        const { data, error } = await client
          .from("profiles")
          .select("display_name, role")
          .eq("id", authUser.id)
          .maybeSingle();

        if (!active || error || !data) return;

        setUser((current) => {
          if (current?.id !== authUser.id) return current;
          const displayName =
            typeof data.display_name === "string" && data.display_name.trim()
              ? data.display_name.trim()
              : current.name;
          const role: "admin" | "member" =
            data.role === "admin" ? "admin" : current.role;

          return {
            ...current,
            name: displayName,
            initials: makeInitials(displayName),
            role,
          };
        });
      });
    };

    if (!isSupabaseConfigured || !client) {
      if (typeof window !== "undefined") {
        try {
          const saved = localStorage.getItem("authUser");
          if (saved && active) {
            setUser(JSON.parse(saved) as AuthIdentity);
          } else if (active) {
            setUser(null);
          }
        } catch {
          if (active) setUser(null);
        }
      }
      if (active) setLoading(false);
      return () => {
        active = false;
      };
    }

    client.auth
      .getSession()
      .then(({ data }) => {
        if (!active) return;
        loadProfile(data.session?.user ?? null);
        setLoading(false);
      })
      .catch(() => {
        if (active) {
          setUser(null);
          setLoading(false);
        }
      });

    const { data: listener } = client.auth.onAuthStateChange((_event, session) => {
      if (!active) return;
      loadProfile(session?.user ?? null);
      setLoading(false);
    });

    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  const setLocalUser = (nextUser: AuthIdentity | null) => {
    setUser(nextUser);
    if (typeof window !== "undefined") {
      try {
        if (nextUser) {
          localStorage.setItem("authUser", JSON.stringify(nextUser));
        } else {
          localStorage.removeItem("authUser");
        }
      } catch {
        // ignore storage errors
      }
    }
  };

  return (
    <AuthContext.Provider value={{ user, loading, setLocalUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside <AuthProvider>");
  }
  return ctx;
}
