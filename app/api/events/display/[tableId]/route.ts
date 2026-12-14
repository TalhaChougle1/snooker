import { NextRequest } from "next/server";
import { subscribe } from "@/lib/sse";

export async function GET(request: NextRequest, { params }: { params: Promise<{ tableId: string }> }) {
  const { tableId } = await params;
  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    start(controller) {
      const heartbeat = setInterval(() => {
        try { controller.enqueue(encoder.encode(": heartbeat\n\n")); } catch { clearInterval(heartbeat); }
      }, 25000);

      const unsubscribe = subscribe(
        "DISPLAY",
        tableId,
        (data) => {
          try { controller.enqueue(encoder.encode(data)); } catch { /* */ }
        },
        () => {
          clearInterval(heartbeat);
          try { controller.close(); } catch { /* */ }
        }
      );

      request.signal.addEventListener("abort", () => {
        clearInterval(heartbeat);
        unsubscribe();
        try { controller.close(); } catch { /* */ }
      });
    },
  });

  return new Response(stream, {
    headers: { "Content-Type": "text/event-stream", "Cache-Control": "no-cache", Connection: "keep-alive", "X-Accel-Buffering": "no" },
  });
}
