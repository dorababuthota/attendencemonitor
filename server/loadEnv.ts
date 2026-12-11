import { config } from "dotenv";

// Vite loads .env.local automatically for the browser build. Node scripts and
// the local API need to load it explicitly, then fall back to .env for any
// values that only exist there. Existing variables are never overwritten.
config({ path: ".env.local" });
config();
