import { timingSafeEqual } from "node:crypto";
import { createClient } from "@supabase/supabase-js";

export class SetupError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "SetupError";
    this.status = status;
  }
}

export interface PrincipalSetupStatus {
  needsPrincipal: boolean;
  requiresSetupKey: boolean;
}

export interface PrincipalSetupInput {
  fullName: string;
  email: string;
  password: string;
  setupKey: string;
}

function serverConfig() {
  const url = process.env.SUPABASE_URL?.trim().replace(/\/+$/, "") ?? "";
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ?? "";
  if (!url || !serviceKey) {
    throw new SetupError(
      500,
      "Principal setup is not configured. Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY on the server.",
    );
  }
  return { url, serviceKey, setupKey: process.env.PRINCIPAL_SETUP_KEY?.trim() ?? "" };
}

function adminClient() {
  const { url, serviceKey } = serverConfig();
  return createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}

export function parseSetupInput(body: unknown): PrincipalSetupInput {
  let parsed = body;
  if (typeof parsed === "string") {
    try {
      parsed = JSON.parse(parsed) as unknown;
    } catch {
      throw new SetupError(400, "Request body must be valid JSON.");
    }
  }
  if (!parsed || typeof parsed !== "object") {
    throw new SetupError(400, "Request body must be a JSON object.");
  }
  const { fullName, email, password, setupKey } = parsed as Record<string, unknown>;
  if (typeof fullName !== "string" || fullName.trim().length < 2) {
    throw new SetupError(400, "Enter the Principal's full name.");
  }
  if (typeof email !== "string" || !/^\S+@\S+\.\S+$/.test(email.trim())) {
    throw new SetupError(400, "Enter a valid email address.");
  }
  if (typeof password !== "string" || password.length < 8) {
    throw new SetupError(400, "Choose a password with at least 8 characters.");
  }
  if (password.length > 128) {
    throw new SetupError(400, "The password is too long.");
  }
  return {
    fullName: fullName.trim(),
    email: email.trim().toLowerCase(),
    password,
    setupKey: typeof setupKey === "string" ? setupKey.trim() : "",
  };
}

async function needsPrincipal(): Promise<boolean> {
  const admin = adminClient();
  const { count, error } = await admin
    .from("profiles")
    .select("id", { count: "exact", head: true })
    .eq("role", "principal");
  if (error) {
    throw new SetupError(500, "Could not check whether setup is still available.");
  }
  return (count ?? 0) === 0;
}

export async function getPrincipalSetupStatus(): Promise<PrincipalSetupStatus> {
  const { setupKey } = serverConfig();
  const available = await needsPrincipal();
  if (!available) {
    return { needsPrincipal: false, requiresSetupKey: true };
  }
  if (!setupKey) {
    throw new SetupError(
      503,
      "Principal setup is disabled. Set PRINCIPAL_SETUP_KEY on the server before creating the first Principal.",
    );
  }
  return { needsPrincipal: true, requiresSetupKey: true };
}

function setupKeyMatches(expected: string, provided: string): boolean {
  const a = Buffer.from(expected);
  const b = Buffer.from(provided);
  return a.length === b.length && timingSafeEqual(a, b);
}

function duplicateEmail(error: { message: string }): boolean {
  return /already (been )?registered|already exists|email address is already/i.test(error.message);
}

export async function createPrincipal(body: unknown): Promise<{ userId: string }> {
  const input = parseSetupInput(body);
  const config = serverConfig();

  if (!(await needsPrincipal())) {
    throw new SetupError(409, "Setup has already been completed. Sign in with the existing Principal account.");
  }

  if (!config.setupKey) {
    throw new SetupError(
      503,
      "Principal setup is disabled. Set PRINCIPAL_SETUP_KEY on the server before creating the first Principal.",
    );
  }

  if (!setupKeyMatches(config.setupKey, input.setupKey)) {
    throw new SetupError(403, "The setup key is incorrect.");
  }

  const admin = adminClient();
  const { data: created, error: createError } = await admin.auth.admin.createUser({
    email: input.email,
    password: input.password,
    email_confirm: true,
    user_metadata: {
      full_name: input.fullName,
      role: "principal",
      branch_id: null,
    },
  });

  if (createError || !created.user) {
    if (createError && duplicateEmail(createError)) {
      throw new SetupError(409, "An account with that email already exists.");
    }
    throw new SetupError(500, createError?.message ?? "The Principal account could not be created.");
  }

  const { error: profileError } = await admin.from("profiles").insert({
    id: created.user.id,
    email: input.email,
    full_name: input.fullName,
    role: "principal",
    branch_id: null,
    is_active: true,
  });

  if (profileError) {
    await admin.auth.admin.deleteUser(created.user.id).catch(() => undefined);
    if (/duplicate key|unique constraint|one_principal/i.test(profileError.message)) {
      throw new SetupError(409, "Setup has already been completed by another account.");
    }
    throw new SetupError(500, "The account was created but the staff profile could not be saved.");
  }

  return { userId: created.user.id };
}

export function corsHeaders(origin: string | undefined): Record<string, string> {
  const configured = process.env.APP_URL?.trim().replace(/\/+$/, "");
  let allowOrigin = "*";
  if (origin) {
    const originRoot = origin.replace(/\/+$/, "");
    const configuredOrigin = configured ? new URL(configured).origin : "";
    if (originRoot === configuredOrigin || /^http:\/\/localhost:\d+$/.test(originRoot)) {
      allowOrigin = originRoot;
    }
  }
  return {
    "Access-Control-Allow-Origin": allowOrigin,
    "Access-Control-Allow-Headers": "authorization, content-type",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    Vary: "Origin",
  };
}
