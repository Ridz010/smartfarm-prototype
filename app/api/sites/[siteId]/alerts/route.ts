import { siteContext } from "@/server/api";

export async function GET(_req: Request, ctx: RouteContext<"/api/sites/[siteId]/alerts">) {
  const c = await siteContext(ctx.params);
  if (c instanceof Response) return c;
  const { store } = c.hub;
  const alerts = store.bySite(store.alerts, c.siteId).sort((a, b) => b.openedAt.localeCompare(a.openedAt));
  return Response.json({ alerts });
}
