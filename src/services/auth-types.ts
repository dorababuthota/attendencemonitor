import type { Profile } from "@/types/domain";

export type AuthListener = (profile: Profile | null) => void;

export interface AuthService {
  getCurrentProfile(): Promise<Profile | null>;
  signIn(email: string, password: string): Promise<Profile>;
  signOut(): Promise<void>;
  onChange(listener: AuthListener): () => void;
}
