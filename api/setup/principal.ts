import type { VercelRequest, VercelResponse } from "@vercel/node";
import {
  SetupError,
  corsHeaders,
  createPrincipal,
  getPrincipalSetupStatus,
} from "../../server/principalSetup";

export default async function handler(request: VercelRequest, response: VercelResponse) {
  const origin = Array.isArray(request.headers.origin)
    ? request.headers.origin[0]
    : request.headers.origin;
  for (const [key, value] of Object.entries(corsHeaders(origin))) {
    response.setHeader(key, value);
  }

  if (request.method === "OPTIONS") {
    response.status(204).end();
    return;
  }

  try {
    if (request.method === "GET") {
      response.status(200).json(await getPrincipalSetupStatus());
      return;
    }
    if (request.method === "POST") {
      response.status(201).json(await createPrincipal(request.body));
      return;
    }
    response.setHeader("Allow", "GET, POST, OPTIONS");
    response.status(405).json({ error: "Method not allowed." });
  } catch (error) {
    if (error instanceof SetupError) {
      response.status(error.status).json({ error: error.message });
      return;
    }
    console.error("principal setup failed", error);
    response.status(500).json({ error: "Principal setup could not be completed." });
  }
}
