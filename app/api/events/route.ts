import { NextRequest } from "next/server";
import { getSessionFromRequest } from "@/lib/auth";
import { subscribe } from "@/lib/sse";
import { Role } from "@prisma/client";
import { startTimerJob } from "@/lib/timer-job";

startTimerJob();

export async function GET(request: NextRequest) {
  const auth = await getSessionFromRequest(request);
  if (!auth) {
    return new Response("Unauthorised", { status: 401 });
  }

  const role = auth.user.role;
  if (role !== Role.STAFF && role !== Role.SUPER_ADMIN && role !== Role.KITCHEN) {
    return new Response("Forbidden", { status: 403 });
  }

  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    start(controller) {
      // Send a heartbeat comment to keep connection alive
      const heartbeat = setInterval(() => {
        try {
          controller.enqueue(encoder.encode(": heartbeat\n\n"));
        } catch {
          clearInterval(heartbeat);
        }
      }, 25000);

      const unsubscribe = subscribe(
        role,
        null,
        (data) => {
          try {
            controller.enqueue(encoder.encode(data));
          } catch {
            /* client disconnected */
          }
        },
        () => {
          clearInterval(heartbeat);
          try { controller.close(); } catch { /* already closed */ }
        },
        auth.user.branchId
      );

      // Cleanup on stream cancel
      request.signal.addEventListener("abort", () => {
        clearInterval(heartbeat);
        unsubscribe();
        try { controller.close(); } catch { /* already closed */ }
      });
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
