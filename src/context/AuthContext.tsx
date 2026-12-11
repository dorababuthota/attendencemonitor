import { useQueryClient } from "@tanstack/react-query";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { authService } from "@/services";
import type { Profile, StaffRole } from "@/types/domain";

interface AuthContextValue {
  profile: Profile | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<Profile>;
  signOut: () => Promise<void>;
  refresh: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const queryClient = useQueryClient();

  const refresh = useCallback(async () => {
    const next = await authService.getCurrentProfile();
    setProfile(next);
  }, []);

  useEffect(() => {
    let active = true;
    authService
      .getCurrentProfile()
      .then((next) => {
        if (active) setProfile(next);
      })
      .catch(() => {
        if (active) setProfile(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    const unsubscribe = authService.onChange((next) => {
      if (active) setProfile(next);
    });
    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  const signIn = useCallback(
    async (email: string, password: string) => {
      const next = await authService.signIn(email, password);
      queryClient.clear();
      setProfile(next);
      return next;
    },
    [queryClient],
  );

  const signOut = useCallback(async () => {
    await authService.signOut();
    queryClient.clear();
    setProfile(null);
  }, [queryClient]);

  const value = useMemo(
    () => ({ profile, loading, signIn, signOut, refresh }),
    [profile, loading, signIn, signOut, refresh],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used inside AuthProvider");
  return context;
}

export function roleHome(role: StaffRole): string {
  if (role === "principal") return "/principal";
  if (role === "hod") return "/branch";
  return "/attendance";
}
