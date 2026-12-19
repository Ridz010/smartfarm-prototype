import { siteContext } from "@/server/api";

/**
 * Server-Sent Events: pushes a full LiveSnapshot on every telemetry frame.
 * SSE over plain HTTP survives the proxies and flaky 3G at the kelurahan better
 * than WebSockets, and EventSource reconnects by itself (see `retry:` below).
 */
export async function GET(req: Request, ctx: RouteContext<"/api/sites/[siteId]/stream">) {
  const c = await siteContext(ctx.params);
  if (c instanceof Response) return c;
  const { hub, siteId } = c;
  const encoder = new TextEncoder();
  let cleanup = () => {};

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      let closed = false;
      const write = (chunk: string) => {
        if (closed) return;
        try {
          controller.enqueue(encoder.encode(chunk));
        } catch {
          cleanup();
        }
      };
      write("retry: 3000\n\n");
      write(`event: snapshot\ndata: ${JSON.stringify(hub.snapshot(siteId))}\n\n`);
      const unsubscribe = hub.subscribe(siteId, (snap) => write(`event: snapshot\ndata: ${JSON.stringify(snap)}\n\n`));
      // Comment frames keep idle mobile carriers from cutting the connection.
      const ping = setInterval(() => write(": ping\n\n"), 20_000);
      cleanup = () => {
        if (closed) return;
        closed = true;
        clearInterval(ping);
        unsubscribe();
        try {
          controller.close();
        } catch {}
      };
      req.signal.addEventListener("abort", cleanup);
    },
    cancel() {
      cleanup();
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
