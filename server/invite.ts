import { createClient } from "@supabase/supabase-js";

export class HttpError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "HttpError";
    this.status = status;
  }
}

interface InviteInput {
  email: string;
  fullName: string;
}

interface InviteResult {
  userId: string;
}

interface CallerProfile {
  id: string;
  role: "principal" | "hod" | "faculty";
  branch_id: string | null;
  is_active: boolean;
}

export function parseInviteInput(body: unknown): InviteInput {
  let parsed = body;
  if (typeof parsed === "string") {
    try {
      parsed = JSON.parse(parsed) as unknown;
    } catch {
      throw new HttpError(400, "Request body must be valid JSON.");
    }
  }
  if (!parsed || typeof parsed !== "object") {
    throw new HttpError(400, "Request body must be a JSON object.");
  }
  const { email, fullName } = parsed as Record<string, unknown>;
  if (typeof email !== "string" || !/^\S+@\S+\.\S+$/.test(email.trim())) {
    throw new HttpError(400, "Enter a valid email address.");
  }
  if (typeof fullName !== "string" || fullName.trim().length < 2) {
    throw new HttpError(400, "Enter the faculty member's full name.");
  }
  return { email: email.trim().toLowerCase(), fullName: fullName.trim() };
}

function serverConfig() {
  const url = process.env.SUPABASE_URL?.trim().replace(/\/+$/, "") ?? "";
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ?? "";
  if (!url || !serviceKey) {
    throw new HttpError(
      500,
      "Staff invitations are not configured. Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY on the server.",
    );
  }
  return { url, serviceKey };
}

function duplicateEmail(error: { message: string }): boolean {
  return /already (been )?registered|already exists|email address is already/i.test(error.message);
}

export async function inviteStaffMember(token: string | null, body: unknown): Promise<InviteResult> {
  if (!token) {
    throw new HttpError(401, "A valid staff session is required.");
  }
  const input = parseInviteInput(body);
  const { url, serviceKey } = serverConfig();

  const admin = createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });

  const { data: authData, error: authError } = await admin.auth.getUser(token);
  if (authError || !authData.user) {
    throw new HttpError(401, "Your session has expired. Please sign in again.");
  }

  const { data: caller, error: callerError } = await admin
    .from("profiles")
    .select("id, role, branch_id, is_active")
    .eq("id", authData.user.id)
    .maybeSingle<CallerProfile>();
  if (callerError) {
    throw new HttpError(500, "The staff profile could not be verified.");
  }
  if (!caller || !caller.is_active) {
    throw new HttpError(403, "Only an active staff account can invite faculty.");
  }
  if (caller.role !== "hod" || !caller.branch_id) {
    throw new HttpError(403, "Only an HOD can invite faculty to a branch.");
  }

  const { data: existing, error: existingError } = await admin
    .from("profiles")
    .select("id")
    .eq("email", input.email)
    .maybeSingle<{ id: string }>();
  if (existingError) {
    throw new HttpError(500, "Could not check for an existing staff account.");
  }
  if (existing) {
    throw new HttpError(409, "A staff account with that email already exists.");
  }

  const appUrl = process.env.APP_URL?.trim().replace(/\/+$/, "");
  const redirectTo = appUrl ? `${appUrl}/login` : undefined;

  const { data: invited, error: inviteError } = await admin.auth.admin.inviteUserByEmail(input.email, {
    redirectTo,
    data: {
      full_name: input.fullName,
      role: "faculty",
      branch_id: caller.branch_id,
    },
  });
  if (inviteError || !invited.user) {
    if (inviteError && duplicateEmail(inviteError)) {
      throw new HttpError(409, "A staff account with that email already exists.");
    }
    throw new HttpError(500, inviteError?.message ?? "The invitation could not be sent.");
  }

  const { error: profileError } = await admin.from("profiles").insert({
    id: invited.user.id,
    email: input.email,
    full_name: input.fullName,
    role: "faculty",
    branch_id: caller.branch_id,
    is_active: true,
  });

  if (profileError) {
    // Roll back the auth user so a retry can succeed with the same address.
    await admin.auth.admin.deleteUser(invited.user.id).catch(() => undefined);
    if (/duplicate key|unique constraint/i.test(profileError.message)) {
      throw new HttpError(409, "A staff account with that email already exists.");
    }
    throw new HttpError(500, "The invitation was created but the staff profile could not be saved.");
  }

  return { userId: invited.user.id };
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
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    Vary: "Origin",
  };
}
