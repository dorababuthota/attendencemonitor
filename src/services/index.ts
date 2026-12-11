import { supabaseBackend } from "@/services/supabaseBackend";
import { supabaseAuthService } from "@/services/supabaseAuth";
import type { Backend } from "@/services/backend-types";
import type { AuthService } from "@/services/auth-types";

export const backend: Backend = supabaseBackend;
export const authService: AuthService = supabaseAuthService;

export type { Backend } from "@/services/backend-types";
export type { AuthService } from "@/services/auth-types";
