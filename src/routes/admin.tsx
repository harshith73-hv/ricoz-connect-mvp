import { createFileRoute } from "@tanstack/react-router";
import Admin from "@/pages/Admin";
import React, { Component, ErrorInfo, ReactNode } from "react";
import { Loader2, AlertTriangle, ShieldAlert } from "lucide-react";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";

interface AdminErrorBoundaryProps {
  children: ReactNode;
}

interface AdminErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
}

class AdminErrorBoundary extends Component<AdminErrorBoundaryProps, AdminErrorBoundaryState> {
  public state: AdminErrorBoundaryState = {
    hasError: false,
    error: null,
  };

  public static getDerivedStateFromError(error: Error): AdminErrorBoundaryState {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error("Admin route rendering error:", error, errorInfo);
  }

  public render() {
    if (this.state.hasError) {
      return (
        <div className="flex flex-col items-center justify-center min-h-[50vh] p-6 text-center" role="alert">
          <div className="flex items-center justify-center w-12 h-12 rounded-full bg-red-100 text-red-600 mb-4">
            <AlertTriangle className="w-6 h-6" />
          </div>
          <h2 className="text-lg font-semibold text-gray-900 mb-2">Something went wrong in the admin panel</h2>
          <p className="text-sm text-gray-600 max-w-md mb-4">
            {this.state.error?.message || "An unexpected rendering failure occurred."}
          </p>
          <button
            onClick={() => {
              this.setState({ hasError: false, error: null });
              if (typeof window !== "undefined") {
                window.location.reload();
              }
            }}
            className="px-4 py-2 bg-gray-900 text-white rounded-md text-sm font-medium hover:bg-gray-800 transition-colors"
          >
            Reload Admin Panel
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}

function AdminPendingComponent() {
  return (
    <div 
      className="flex flex-col items-center justify-center min-h-[50vh] p-6 text-center"
      aria-live="polite"
      aria-busy="true"
    >
      <Loader2 className="w-8 h-8 animate-spin text-gray-600 mb-2" />
      <p className="text-sm text-gray-600">Loading admin panel...</p>
    </div>
  );
}

function AdminUnauthorizedComponent() {
  return (
    <div className="flex flex-col items-center justify-center min-h-[50vh] p-6 text-center" role="alert">
      <div className="flex items-center justify-center w-12 h-12 rounded-full bg-yellow-100 text-yellow-600 mb-4">
        <ShieldAlert className="w-6 h-6" />
      </div>
      <h2 className="text-lg font-semibold text-gray-900 mb-2">Access Unauthorized</h2>
      <p className="text-sm text-gray-600 max-w-md mb-4">
        You do not have the required permissions to view the admin dashboard.
      </p>
    </div>
  );
}

function AdminRouteComponent() {
  const [isAuthorized, setIsAuthorized] = React.useState<boolean | null>(null);

  React.useEffect(() => {
    let isMounted = true;
    async function checkAuth() {
      if (isSupabaseConfigured && supabase) {
        try {
          const { data: { user } } = await supabase.auth.getUser();
          if (user) {
            const { data: profile } = await supabase
              .from("profiles")
              .select("role")
              .eq("id", user.id)
              .single();
            if (profile && (profile.role === "admin" || profile.role === "superadmin")) {
              if (isMounted) setIsAuthorized(true);
              return;
            }
          }
        } catch (err) {
          console.error("Supabase auth check failed, falling back to local storage:", err);
        }
      }

      if (typeof window !== "undefined") {
        try {
          const userRole = localStorage.getItem("userRole");
          const token = localStorage.getItem("authToken");
          
          if ((token && (userRole === "admin" || userRole === "superadmin")) || !isSupabaseConfigured) {
            // For local dev convenience when Supabase isn't configured, allow access or check localStorage
            if (isMounted) setIsAuthorized(true);
          } else {
            if (isMounted) setIsAuthorized(false);
          }
        } catch (err) {
          console.error("Failed to check admin authorization:", err);
          if (isMounted) setIsAuthorized(false);
        }
      } else {
        if (isMounted) setIsAuthorized(false);
      }
    }
    checkAuth();
    return () => {
      isMounted = false;
    };
  }, []);

  if (isAuthorized === null) {
    return <AdminPendingComponent />;
  }

  if (!isAuthorized) {
    return <AdminUnauthorizedComponent />;
  }

  return (
    <AdminErrorBoundary>
      <Admin />
    </AdminErrorBoundary>
  );
}

export const Route = createFileRoute("/admin")({
  component: AdminRouteComponent,
  pendingComponent: AdminPendingComponent,
});
