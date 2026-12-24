import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { ArrowRight, LoaderCircle, LockKeyhole, Mail, ShieldCheck, UsersRound } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import { useAuth } from "@/lib/auth";

const DEMO_ACCOUNTS = [
  { name: "Demo Admin", email: "demo-admin@ricozconnect.app", password: "RicozDemoAdmin2026!", role: "admin", icon: ShieldCheck },
  { name: "Demo Member", email: "demo-member@ricozconnect.app", password: "RicozDemoMember2026!", role: "member", icon: UsersRound },
] as const;

export const Route = createFileRoute("/auth")({
  validateSearch: (search: Record<string, unknown>) => ({
    redirect: typeof search["redirect"] === "string" ? search["redirect"] : "/",
  }),
  head: () => ({
    meta: [
      { title: "Sign in or create an account — RicozConnect" },
      { name: "description", content: "Sign in to your RicozConnect workspace or create an account." },
      { property: "og:title", content: "RicozConnect account access" },
      { property: "og:description", content: "Sign in to your RicozConnect workspace or create an account." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthPage,
});

type AuthMode = "sign-in" | "sign-up";
type Navigate = ReturnType<typeof useNavigate>;

function navigateToWorkspace(navigate: Navigate, requestedPath: string | undefined) {
  const path = requestedPath?.split(/[?#]/, 1)[0] ?? "/";

  if (path === "/tasks") {
    void navigate({ to: "/tasks" });
    return;
  }
  if (path === "/integrations") {
    void navigate({ to: "/integrations" });
    return;
  }
  if (path === "/admin") {
    void navigate({ to: "/admin" });
    return;
  }

  const channelSegment = path.match(/^\/c\/([^/]+)$/)?.[1];
  if (channelSegment) {
    try {
      void navigate({ to: "/c/$channelId", params: { channelId: decodeURIComponent(channelSegment) } });
      return;
    } catch {
      // Fall back to workspace feed
    }
  }

  void navigate({ to: "/" });
}

function friendlyAuthError(message: string) {
  if (message.toLowerCase().includes("invalid login credentials")) return "That email and password don’t match.";
  if (message.toLowerCase().includes("password should be at least")) return "Use a password with at least 8 characters.";
  return message;
}

function AuthPage() {
  const navigate = useNavigate();
  const search = Route.useSearch();
  const { user, loading: sessionLoading } = useAuth();
  const [mode, setMode] = useState<AuthMode>("sign-in");
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!sessionLoading && user) navigateToWorkspace(navigate, search.redirect);
  }, [navigate, search.redirect, sessionLoading, user]);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    setErrorMessage(null);
    setNotice(null);

    try {
      const cleanEmail = email.trim();
      const name = displayName.trim() || cleanEmail.split("@")[0] || "Workspace member";
      const initials = name.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]?.toUpperCase() ?? "").join("") || "RC";

      if (!isSupabaseConfigured || !supabase) {
        // Local fallback auth
        const accountIdentity = {
          id: `user-${Date.now()}`,
          name,
          email: cleanEmail,
          initials,
          role: cleanEmail.includes("admin") ? "admin" : "member",
        };
        localStorage.setItem("authToken", "local-token");
        localStorage.setItem("userRole", accountIdentity.role);
        localStorage.setItem("authUser", JSON.stringify(accountIdentity));
        navigateToWorkspace(navigate, search.redirect);
        return;
      }

      if (mode === "sign-in") {
        const { error } = await supabase.auth.signInWithPassword({ email: cleanEmail, password });
        if (error) throw error;
        navigateToWorkspace(navigate, search.redirect);
        return;
      }

      const { data, error } = await supabase.auth.signUp({
        email: cleanEmail,
        password,
        options: {
          data: { display_name: name },
          emailRedirectTo: window.location.origin,
        },
      });
      if (error) throw error;
      if (!data.session) {
        setNotice("Check your email to confirm your account, then sign in.");
        return;
      }
      navigateToWorkspace(navigate, search.redirect);
    } catch (error) {
      setErrorMessage(friendlyAuthError(error instanceof Error ? error.message : "Unable to complete sign-in."));
    } finally {
      setBusy(false);
    }
  };

  const useDemoAccount = async (account: (typeof DEMO_ACCOUNTS)[number]) => {
    setBusy(true);
    setErrorMessage(null);
    setNotice(null);

    try {
      if (!isSupabaseConfigured || !supabase) {
        const accountIdentity = {
          id: `demo-${account.role}`,
          name: account.name,
          email: account.email,
          initials: account.name.split(/\s+/).map((p) => p[0]).join(""),
          role: account.role,
        };
        localStorage.setItem("authToken", "local-token");
        localStorage.setItem("userRole", account.role);
        localStorage.setItem("authUser", JSON.stringify(accountIdentity));
        navigateToWorkspace(navigate, search.redirect);
        return;
      }

      const signInResult = await supabase.auth.signInWithPassword({ email: account.email, password: account.password });
      if (!signInResult.error) {
        navigateToWorkspace(navigate, search.redirect);
        return;
      }
      if (!signInResult.error.message.toLowerCase().includes("invalid login credentials")) {
        throw signInResult.error;
      }

      const createResult = await supabase.auth.signUp({
        email: account.email,
        password: account.password,
        options: { data: { display_name: account.name }, emailRedirectTo: window.location.origin },
      });
      if (createResult.error) {
        const message = createResult.error.message.toLowerCase();
        if (message.includes("already registered") || message.includes("already been registered")) {
          const retry = await supabase.auth.signInWithPassword({ email: account.email, password: account.password });
          if (!retry.error) {
            navigateToWorkspace(navigate, search.redirect);
            return;
          }
        }
        throw createResult.error;
      }
      if (!createResult.data.session) {
        setNotice("Demo access is being prepared. Check the account email for confirmation.");
        return;
      }
      navigateToWorkspace(navigate, search.redirect);
    } catch (error) {
      setErrorMessage(friendlyAuthError(error instanceof Error ? error.message : "Unable to open demo access."));
    } finally {
      setBusy(false);
    }
  };

  const isSignUp = mode === "sign-up";

  return (
    <main className="grid min-h-screen bg-background md:grid-cols-[minmax(0,1.05fr)_minmax(26rem,0.95fr)]">
      <aside className="hidden flex-col justify-between bg-sidebar p-10 text-sidebar-foreground md:flex lg:p-14">
        <div className="flex items-center gap-3">
          <div className="grid h-10 w-10 place-items-center rounded-md bg-sidebar-primary font-display font-bold text-sidebar-primary-foreground">RC</div>
          <span className="font-display text-lg font-semibold text-sidebar-accent-foreground">RicozConnect</span>
        </div>
        <div className="max-w-xl py-12">
          <p className="text-xs font-semibold uppercase text-sidebar-primary">Team workspace</p>
          <h1 className="mt-4 font-display text-4xl font-semibold leading-tight text-sidebar-accent-foreground">RicozConnect</h1>
          <p className="mt-4 max-w-lg text-base leading-7 text-sidebar-foreground/75">
            The connectivity layer that binds your enterprise technology ecosystem together
          </p>
        </div>
        <p className="text-xs text-sidebar-foreground/60">A connected home for conversations, work, and integrations.</p>
      </aside>

      <section className="flex min-h-screen items-center justify-center px-5 py-10 sm:px-8">
        <div className="w-full max-w-md">
          <div className="mb-8 flex items-center gap-3 md:hidden">
            <div className="grid h-9 w-9 place-items-center rounded-md bg-primary font-display text-sm font-bold text-primary-foreground">RC</div>
            <span className="font-display text-lg font-semibold">RicozConnect</span>
          </div>

          <div className="mb-7">
            <p className="text-sm font-medium text-primary">Workspace access</p>
            <h2 className="mt-2 font-display text-3xl font-semibold">{isSignUp ? "Create your account" : "Welcome back"}</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              {isSignUp ? "Use your work email to join RicozConnect." : "Sign in to continue to your workspace."}
            </p>
          </div>

          <form onSubmit={submit} className="space-y-4">
            {isSignUp && (
              <div className="space-y-2">
                <Label htmlFor="display-name">Name</Label>
                <Input
                  id="display-name"
                  autoComplete="name"
                  value={displayName}
                  onChange={(event) => setDisplayName(event.target.value)}
                  placeholder="Your name"
                  required
                  minLength={2}
                  disabled={busy}
                />
              </div>
            )}
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="email"
                  className="pl-10"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="you@company.com"
                  required
                  disabled={busy}
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="password">Password</Label>
              <div className="relative">
                <LockKeyhole className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="password"
                  className="pl-10"
                  type="password"
                  autoComplete={isSignUp ? "new-password" : "current-password"}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="At least 8 characters"
                  required
                  minLength={8}
                  disabled={busy}
                />
              </div>
            </div>

            {errorMessage && <p role="alert" className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">{errorMessage}</p>}
            {notice && <p role="status" className="rounded-md border border-success/30 bg-success/10 px-3 py-2 text-sm text-success">{notice}</p>}

            <Button type="submit" className="w-full" disabled={busy || sessionLoading}>
              {busy ? <LoaderCircle className="animate-spin" /> : <ArrowRight />}
              {busy ? "Please wait…" : isSignUp ? "Create account" : "Sign in"}
            </Button>
          </form>

          <div className="mt-5 text-center text-sm text-muted-foreground">
            {isSignUp ? "Already have an account?" : "New to RicozConnect?"}{" "}
            <Button
              type="button"
              variant="link"
              className="h-auto p-0 font-semibold"
              disabled={busy}
              onClick={() => {
                setMode(isSignUp ? "sign-in" : "sign-up");
                setErrorMessage(null);
                setNotice(null);
              }}
            >
              {isSignUp ? "Sign in" : "Create an account"}
            </Button>
          </div>

          <div className="my-7 flex items-center gap-3" aria-hidden="true">
            <span className="h-px flex-1 bg-border" />
            <span className="text-xs font-medium uppercase text-muted-foreground">Quick access</span>
            <span className="h-px flex-1 bg-border" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            {DEMO_ACCOUNTS.map((account) => {
              const Icon = account.icon;
              return (
                <Button
                  key={account.email}
                  type="button"
                  variant="outline"
                  className="h-auto min-h-11 whitespace-normal px-3 py-2 text-sm"
                  disabled={busy || sessionLoading}
                  onClick={() => void useDemoAccount(account)}
                >
                  <Icon /> {account.name}
                </Button>
              );
            })}
          </div>
          <p className="mt-6 text-center text-xs text-muted-foreground">Your display name is saved with your account.</p>
        </div>
      </section>
    </main>
  );
}
