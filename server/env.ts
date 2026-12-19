import "server-only";

/**
 * Environment resolution. Every external service is optional: a missing
 * credential switches that layer to its local fallback instead of crashing,
 * so `npm run dev` works on a fresh clone.
 */

export interface ServerEnv {
  dataSource: "auto" | "mock" | "mqtt";
  mqtt: { url: string; username: string; password: string } | null;
  firebase: {
    projectId: string;
    clientEmail: string;
    privateKey: string;
    databaseURL: string;
  } | null;
  ingestToken: string | null;
  seedDemoData: boolean;
}

function readEnv(): ServerEnv {
  const e = process.env;

  const mqtt =
    e.HIVEMQ_URL && e.HIVEMQ_USERNAME && e.HIVEMQ_PASSWORD
      ? { url: e.HIVEMQ_URL, username: e.HIVEMQ_USERNAME, password: e.HIVEMQ_PASSWORD }
      : null;

  const firebase =
    e.FIREBASE_PROJECT_ID && e.FIREBASE_CLIENT_EMAIL && e.FIREBASE_PRIVATE_KEY && e.FIREBASE_DATABASE_URL
      ? {
          projectId: e.FIREBASE_PROJECT_ID,
          clientEmail: e.FIREBASE_CLIENT_EMAIL,
          // .env files keep the PEM key on one line with literal "\n".
          privateKey: e.FIREBASE_PRIVATE_KEY.replace(/\\n/g, "\n"),
          databaseURL: e.FIREBASE_DATABASE_URL,
        }
      : null;

  const ds = e.DATA_SOURCE === "mock" || e.DATA_SOURCE === "mqtt" ? e.DATA_SOURCE : "auto";

  return {
    dataSource: ds,
    mqtt,
    firebase,
    ingestToken: e.INGEST_TOKEN || null,
    seedDemoData: e.SEED_DEMO_DATA !== "false",
  };
}

let cached: ServerEnv | null = null;
export function serverEnv(): ServerEnv {
  cached ??= readEnv();
  return cached;
}
