import "server-only";
import { connection } from "next/server";
import { isSiteId } from "@/lib/domain/sites";
import type { Role, SiteId } from "@/lib/domain/types";
import { getHub, type DeviceHub } from "./hub";
import { parseRole } from "./rule-engine/safety-lock";

export function jsonError(status: number, message: string, code?: string) {
  return Response.json({ error: { message, code } }, { status });
}

/**
 * Common prologue for every /api/sites/[siteId] handler.
 * `connection()` is required with Cache Components: these handlers read live,
 * in-memory state, and without it Next.js would prerender them at build time.
 */
export async function siteContext(
  params: Promise<{ siteId: string }>,
): Promise<{ siteId: SiteId; hub: DeviceHub } | Response> {
  await connection();
  const { siteId } = await params;
  if (!isSiteId(siteId)) return jsonError(404, "Titik lokasi tidak ditemukan.");
  return { siteId, hub: getHub() };
}

export function roleOf(req: Request): Role {
  return parseRole(req.headers.get("x-demo-role"));
}

export function forbidObserver(role: Role) {
  return role === "PENGAMAT" ? jsonError(403, "Peran pengamat hanya bisa melihat data.", "FORBIDDEN") : null;
}

export async function readJson<T>(req: Request): Promise<T | null> {
  try {
    return (await req.json()) as T;
  } catch {
    return null;
  }
}

export const cleanText = (v: unknown, max = 300) => (typeof v === "string" ? v.trim().slice(0, max) : "");
export const isIsoDate = (v: unknown): v is string => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v);
