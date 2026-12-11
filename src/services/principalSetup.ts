import { AppError } from "@/lib/utils";

export interface PrincipalSetupStatus {
  needsPrincipal: boolean;
  requiresSetupKey: boolean;
}

export interface PrincipalSetupInput {
  fullName: string;
  email: string;
  password: string;
  setupKey?: string;
}

interface PrincipalSetupResult {
  userId: string;
}

async function request<T>(method: "GET" | "POST", body?: unknown): Promise<T> {
  let response: Response;
  try {
    response = await fetch("/api/setup/principal", {
      method,
      headers: body ? { "content-type": "application/json" } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new AppError(
      "The setup service is unreachable. Make sure the API is deployed and try again.",
    );
  }

  const payload = (await response.json().catch(() => ({}))) as {
    error?: string;
    userId?: string;
    needsPrincipal?: boolean;
    requiresSetupKey?: boolean;
  };

  if (!response.ok) {
    throw new AppError(payload.error ?? "The request could not be completed.");
  }
  return payload as T;
}

export function getPrincipalSetupStatus(): Promise<PrincipalSetupStatus> {
  return request<PrincipalSetupStatus>("GET");
}

export function createPrincipalAccount(input: PrincipalSetupInput): Promise<PrincipalSetupResult> {
  return request<PrincipalSetupResult>("POST", input);
}
