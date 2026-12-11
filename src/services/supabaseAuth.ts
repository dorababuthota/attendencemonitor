import { AppError, friendlyError } from "@/lib/utils";
import { requireSupabase } from "@/lib/supabase";
import { mapProfile } from "@/services/supabaseBackend";
import type { Profile } from "@/types/domain";
import type { AuthListener, AuthService } from "@/services/auth-types";

async function fetchProfile(userId: string): Promise<Profile | null> {
  const client = requireSupabase();
  const { data, error } = await client
    .from("profiles")
    .select("id, email, full_name, role, branch_id, is_active, branch:branches(code, name)")
    .eq("id", userId)
    .maybeSingle();
  if (error) throw new AppError(friendlyError(error.message), error.code);
  if (!data) return null;
  return mapProfile(data as Record<string, unknown>);
}

async function requireActiveProfile(userId: string): Promise<Profile> {
  const profile = await fetchProfile(userId);
  if (!profile) {
    throw new AppError(
      "Your staff profile has not been provisioned yet. Ask the Principal or your HOD to set up your access.",
    );
  }
  if (!profile.is_active) {
    throw new AppError("Your staff account is inactive. Contact the college administrator.");
  }
  return profile;
}

export const supabaseAuthService: AuthService = {
  async getCurrentProfile(): Promise<Profile | null> {
    const client = requireSupabase();
    const { data, error } = await client.auth.getSession();
    if (error) throw new AppError(friendlyError(error.message));
    const userId = data.session?.user.id;
    if (!userId) return null;
    try {
      return await requireActiveProfile(userId);
    } catch (error) {
      await client.auth.signOut();
      throw error;
    }
  },

  async signIn(email: string, password: string): Promise<Profile> {
    const client = requireSupabase();
    const { data, error } = await client.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    if (error) {
      if (/invalid login credentials/i.test(error.message)) {
        throw new AppError("Email or password is incorrect.");
      }
      if (/email not confirmed/i.test(error.message)) {
        throw new AppError("Please confirm your email before signing in.");
      }
      throw new AppError(friendlyError(error.message));
    }
    if (!data.user) throw new AppError("Sign in failed. Please try again.");
    try {
      return await requireActiveProfile(data.user.id);
    } catch (error) {
      await client.auth.signOut();
      throw error;
    }
  },

  async signOut(): Promise<void> {
    await requireSupabase().auth.signOut();
  },

  onChange(listener: AuthListener): () => void {
    const client = requireSupabase();
    let generation = 0;
    const { data } = client.auth.onAuthStateChange((event, session) => {
      const current = ++generation;
      if (event === "SIGNED_OUT" || !session) {
        listener(null);
        return;
      }
      if (event === "SIGNED_IN" || event === "USER_UPDATED" || event === "TOKEN_REFRESHED") {
        queueMicrotask(() => {
          void fetchProfile(session.user.id)
            .then((profile) => {
              if (current !== generation) return;
              listener(profile && profile.is_active ? profile : null);
            })
            .catch(() => {
              if (current === generation) listener(null);
            });
        });
      }
    });
    return () => data.subscription.unsubscribe();
  },
};
