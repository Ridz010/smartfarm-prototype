import "server-only";
import type { LiveSnapshot } from "@/lib/domain/types";
import { serverEnv } from "../env";

/**
 * Firebase mirror.
 *  - Realtime Database `live/{siteId}`: latest device state (small, overwritten).
 *  - Firestore: append-only history and kader logs.
 * firebase-admin is imported lazily so a clone without credentials never loads it.
 * Every call is fire-and-forget: a Firebase outage must not block the control loop.
 */

type Firestore = import("firebase-admin/firestore").Firestore;
type Database = import("firebase-admin/database").Database;

interface Handles {
  firestore: Firestore;
  rtdb: Database;
}

let handles: Promise<Handles | null> | null = null;

async function init(): Promise<Handles | null> {
  const cfg = serverEnv().firebase;
  if (!cfg) return null;
  try {
    const { initializeApp, getApps, cert } = await import("firebase-admin/app");
    const app =
      getApps()[0] ??
      initializeApp({
        credential: cert({ projectId: cfg.projectId, clientEmail: cfg.clientEmail, privateKey: cfg.privateKey }),
        databaseURL: cfg.databaseURL,
      });
    const { getFirestore } = await import("firebase-admin/firestore");
    const { getDatabase } = await import("firebase-admin/database");
    console.info("[firebase] connected to project", cfg.projectId);
    return { firestore: getFirestore(app), rtdb: getDatabase(app) };
  } catch (err) {
    console.error("[firebase] init failed, continuing without mirror:", (err as Error).message);
    return null;
  }
}

function getHandles() {
  handles ??= init();
  return handles;
}

export function firebaseEnabled(): boolean {
  return serverEnv().firebase !== null;
}

function swallow(label: string) {
  return (err: unknown) => console.warn(`[firebase] ${label} failed:`, (err as Error).message);
}

export function mirrorLiveState(snapshot: LiveSnapshot) {
  if (!firebaseEnabled()) return;
  void getHandles().then((h) => {
    if (!h) return;
    const { telemetry, device, pendingCommand } = snapshot;
    return h.rtdb
      .ref(`live/${snapshot.site.id}`)
      .set({ telemetry, device, pendingCommand, updatedAt: snapshot.serverTime })
      .catch(swallow("rtdb live"));
  });
}

/** Write (or overwrite) a document. Collection names follow the README schema. */
export function mirrorDoc(collection: string, id: string, data: object) {
  if (!firebaseEnabled()) return;
  void getHandles().then((h) => {
    if (!h) return;
    // Firestore rejects `undefined` values; strip them via JSON round-trip.
    return h.firestore
      .collection(collection)
      .doc(id)
      .set(JSON.parse(JSON.stringify(data)), { merge: true })
      .catch(swallow(`firestore ${collection}`));
  });
}
