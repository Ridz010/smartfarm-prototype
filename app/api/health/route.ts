import { connection } from "next/server";
import { getHub } from "@/server/hub";

export async function GET() {
  await connection();
  return Response.json({ ok: true, ...getHub().meta() });
}
