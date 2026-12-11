import "./loadEnv";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { HttpError, corsHeaders, inviteStaffMember } from "./invite";
import {
  SetupError,
  corsHeaders as setupCorsHeaders,
  createPrincipal,
  getPrincipalSetupStatus,
} from "./principalSetup";

const port = Number(process.env.API_PORT ?? 8787);

function readBody(request: IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    request.on("data", (chunk: Buffer) => chunks.push(chunk));
    request.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    request.on("error", reject);
  });
}

function send(response: ServerResponse, status: number, payload: unknown) {
  response.writeHead(status, { "content-type": "application/json; charset=utf-8" });
  response.end(JSON.stringify(payload));
}

function applyCors(response: ServerResponse, headers: Record<string, string>) {
  for (const [key, value] of Object.entries(headers)) {
    response.setHeader(key, value);
  }
}

const server = createServer(async (request, response) => {
  const origin = Array.isArray(request.headers.origin) ? request.headers.origin[0] : request.headers.origin;
  const url = new URL(request.url ?? "/", `http://localhost:${port}`);

  if (url.pathname === "/api/setup/principal") {
    applyCors(response, setupCorsHeaders(origin));
    if (request.method === "OPTIONS") {
      response.writeHead(204).end();
      return;
    }
    try {
      if (request.method === "GET") {
        send(response, 200, await getPrincipalSetupStatus());
        return;
      }
      if (request.method === "POST") {
        const raw = await readBody(request);
        send(response, 201, await createPrincipal(raw));
        return;
      }
      response.setHeader("allow", "GET, POST, OPTIONS");
      send(response, 405, { error: "Method not allowed." });
    } catch (error) {
      if (error instanceof SetupError) {
        send(response, error.status, { error: error.message });
        return;
      }
      console.error("principal setup failed", error);
      send(response, 500, { error: "Principal setup could not be completed." });
    }
    return;
  }

  if (url.pathname !== "/api/staff/invite") {
    applyCors(response, corsHeaders(origin));
    send(response, 404, { error: "Not found." });
    return;
  }

  applyCors(response, corsHeaders(origin));
  if (request.method === "OPTIONS") {
    response.writeHead(204).end();
    return;
  }
  if (request.method !== "POST") {
    response.setHeader("allow", "POST, OPTIONS");
    send(response, 405, { error: "Method not allowed." });
    return;
  }

  try {
    const raw = await readBody(request);
    const header = request.headers.authorization;
    const token = header?.match(/^Bearer\s+(.+)$/i)?.[1] ?? null;
    const result = await inviteStaffMember(token, raw);
    send(response, 200, result);
  } catch (error) {
    if (error instanceof HttpError) {
      send(response, error.status, { error: error.message });
      return;
    }
    console.error("staff invite failed", error);
    send(response, 500, { error: "The invitation could not be sent." });
  }
});

server.listen(port, () => {
  console.log(`Attendance API listening on http://localhost:${port}`);
  console.log(`  POST /api/staff/invite`);
  console.log(`  GET  /api/setup/principal`);
  console.log(`  POST /api/setup/principal`);
});

function shutdown() {
  server.close(() => process.exit(0));
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
