import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";
import { Loader2 } from "lucide-react";

export function RequireAuth({ children }) {
  const { user } = useAuth();
  const location = useLocation();
  if (user === null)
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="animate-spin text-electric" data-testid="auth-loading" />
      </div>
    );
  if (!user) return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  return children;
}

export function RequireAdmin({ children }) {
  const { user } = useAuth();
  const location = useLocation();
  if (user === null)
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="animate-spin text-electric" data-testid="auth-loading" />
      </div>
    );
  if (!user) return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  if (user.role !== "admin")
    return (
      <div className="mx-auto max-w-xl px-6 py-24 text-center" data-testid="admin-forbidden">
        <h1 className="font-display text-3xl">Restricted area</h1>
        <p className="mt-3 text-muted-foreground">This dashboard is only available to authorised administrators.</p>
      </div>
    );
  return children;
}
