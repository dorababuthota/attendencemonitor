import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth, roleHome } from "@/context/AuthContext";
import { PageLoader } from "@/components/ui/Card";
import type { StaffRole } from "@/types/domain";
import type { ReactNode } from "react";

export function RequireAuth() {
  const { profile, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="grid min-h-screen place-items-center bg-slate-50">
        <PageLoader label="Restoring your session…" />
      </div>
    );
  }
  if (!profile) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }
  return <Outlet />;
}

export function RoleGuard({ roles, children }: { roles: StaffRole[]; children: ReactNode }) {
  const { profile } = useAuth();
  if (!profile) return null;
  if (!roles.includes(profile.role)) return <Navigate to={roleHome(profile.role)} replace />;
  return <>{children}</>;
}

export function HomeRedirect() {
  const { profile } = useAuth();
  if (!profile) return <Navigate to="/login" replace />;
  return <Navigate to={roleHome(profile.role)} replace />;
}
