import { NextRequest } from "next/server";
import { resolvePublicTable } from "@/lib/public-qr";
import { subscribe } from "@/lib/sse";

export async function GET(request: NextRequest, context: { params: Promise<{ token: string }> }) {
  const { token } = await context.params;
  const record = await resolvePublicTable(token);
  if (!record) return new Response("Invalid or revoked QR", { status: 404 });
  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    start(controller) {
      const heartbeat = setInterval(() => {
        try { controller.enqueue(encoder.encode(": heartbeat\n\n")); } catch { clearInterval(heartbeat); }
      }, 25000);
      const unsubscribe = subscribe(
        "QR",
        record.tableId,
        (data) => {
          const message = JSON.parse(data.replace(/^data: /, "").trim());
          const payload = message.type === "TABLE_UPDATE"
            ? { type: "TABLE_UPDATE", status: typeof message.payload === "object" ? message.payload.status : undefined }
            : null;
          if (payload) controller.enqueue(encoder.encode(`data: ${JSON.stringify(payload)}\n\n`));
        },
        () => { clearInterval(heartbeat); controller.close(); },
      );
      request.signal.addEventListener("abort", () => {
        clearInterval(heartbeat);
        unsubscribe();
        try { controller.close(); } catch {}
      });
    },
  });
  return new Response(stream, {
    headers: { "Content-Type": "text/event-stream", "Cache-Control": "no-cache", "Connection": "keep-alive" },
  });
}
