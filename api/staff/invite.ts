import type { VercelRequest, VercelResponse } from "@vercel/node";
import { HttpError, corsHeaders, inviteStaffMember } from "../../server/invite";

function bearerToken(header: string | string[] | undefined): string | null {
  const value = Array.isArray(header) ? header[0] : header;
  if (!value) return null;
  const match = /^Bearer\s+(.+)$/i.exec(value.trim());
  return match ? match[1] : null;
}

export default async function handler(request: VercelRequest, response: VercelResponse) {
  const origin = Array.isArray(request.headers.origin) ? request.headers.origin[0] : request.headers.origin;
  for (const [key, value] of Object.entries(corsHeaders(origin))) {
    response.setHeader(key, value);
  }

  if (request.method === "OPTIONS") {
    response.status(204).end();
    return;
  }
  if (request.method !== "POST") {
    response.setHeader("Allow", "POST, OPTIONS");
    response.status(405).json({ error: "Method not allowed." });
    return;
  }

  try {
    const result = await inviteStaffMember(
      bearerToken(request.headers.authorization),
      request.body,
    );
    response.status(200).json(result);
  } catch (error) {
    if (error instanceof HttpError) {
      response.status(error.status).json({ error: error.message });
      return;
    }
    console.error("staff invite failed", error);
    response.status(500).json({ error: "The invitation could not be sent." });
  }
}
