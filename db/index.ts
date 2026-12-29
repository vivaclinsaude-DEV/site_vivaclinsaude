import { drizzle } from "drizzle-orm/d1";
import * as schema from "./schema";

type VivaclinRuntime = typeof globalThis & {
  __VIVACLIN_ENV__?: {
    DB?: Parameters<typeof drizzle>[0];
  };
};

export function getDb() {
  const database = (globalThis as VivaclinRuntime).__VIVACLIN_ENV__?.DB;
  if (!database) {
    throw new Error(
      "Cloudflare D1 binding `DB` is unavailable. Set the `d1` field in .openai/hosting.json to `DB` or let your control plane inject the real binding values before using the database."
    );
  }

  return drizzle(database, { schema });
}
