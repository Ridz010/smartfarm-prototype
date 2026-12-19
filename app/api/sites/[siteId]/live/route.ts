import { siteContext } from "@/server/api";

/** One-off snapshot. The dashboard uses /stream; this exists for scripts and debugging. */
export async function GET(_req: Request, ctx: RouteContext<"/api/sites/[siteId]/live">) {
  const c = await siteContext(ctx.params);
  if (c instanceof Response) return c;
  return Response.json(c.hub.snapshot(c.siteId));
}
