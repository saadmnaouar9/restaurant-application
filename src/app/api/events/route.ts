import { getSession } from "@/lib/auth";
import { bus } from "@/lib/events";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(req: Request) {
  const s = await getSession();
  if (!s) return new Response("Unauthorized", { status: 401 });
  const enc = new TextEncoder();
  let off = () => {};
  const stream = new ReadableStream({
    start(c) {
      const send = (d: string) => { try { c.enqueue(enc.encode(d)); } catch {} };
      const h = (e: { restaurantId: string; kind: string; id?: string }) => {
        if (e.restaurantId === s.restaurantId) send(`data: ${JSON.stringify(e)}\n\n`);
      };
      bus.on("evt", h);
      const ping = setInterval(() => send(": ping\n\n"), 20000);
      send("retry: 2000\n\n");
      off = () => { bus.off("evt", h); clearInterval(ping); };
      req.signal.addEventListener("abort", () => { off(); try { c.close(); } catch {} });
    },
    cancel() { off(); },
  });
  return new Response(stream, { headers: { "Content-Type": "text/event-stream", "Cache-Control": "no-cache, no-transform", Connection: "keep-alive" } });
}
