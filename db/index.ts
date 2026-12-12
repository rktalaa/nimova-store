import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import * as schema from "./schema";

let cached: ReturnType<typeof drizzle<typeof schema>> | null = null;

/** The database. Throws a clear error when DATABASE_URL is missing. */
export function db() {
  if (cached) return cached;
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set. Connect Neon to the Vercel project, or put it in .env.local.");
  cached = drizzle(neon(url), { schema });
  return cached;
}

export * as t from "./schema";
