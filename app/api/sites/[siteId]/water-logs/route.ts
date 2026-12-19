import { siteContext } from "@/server/api";

export async function GET(_req: Request, ctx: RouteContext<"/api/sites/[siteId]/water-logs">) {
  const c = await siteContext(ctx.params);
  if (c instanceof Response) return c;
  const { store } = c.hub;
  const logs = store.bySite(store.waterLogs, c.siteId).sort((a, b) => a.date.localeCompare(b.date) || a.bedId.localeCompare(b.bedId));
  const filterLogs = store.bySite(store.filterLogs, c.siteId).sort((a, b) => b.date.localeCompare(a.date));
  return Response.json({ logs, filterLogs, demoData: store.demoData });
}
