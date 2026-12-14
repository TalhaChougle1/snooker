import { EventEmitter } from "events";
import { Role } from "@prisma/client";

declare global {
  // eslint-disable-next-line no-var
  var __sseEmitter: EventEmitter | undefined;
}

const emitter: EventEmitter = global.__sseEmitter ?? new EventEmitter();
emitter.setMaxListeners(500);
if (!global.__sseEmitter) global.__sseEmitter = emitter;

export type SSEEventType =
  | "TABLE_UPDATE"
  | "TIMER_TICK"
  | "TIME_OVER"
  | "WARNING"
  | "DEVICE_STATE"
  | "ALERT"
  | "CREDIT_LOCKED"
  | "FOOD_ORDER";

export type SSEMessage = {
  type: SSEEventType;
  payload: unknown;
  tableId?: string; // for per-table filtering
  branchId?: string;
};

// Role-based event type access
const ROLE_EVENTS: Record<string, SSEEventType[]> = {
  SUPER_ADMIN: ["TABLE_UPDATE", "TIMER_TICK", "TIME_OVER", "WARNING", "DEVICE_STATE", "ALERT", "CREDIT_LOCKED"],
  STAFF: ["TABLE_UPDATE", "TIMER_TICK", "TIME_OVER", "WARNING", "DEVICE_STATE", "FOOD_ORDER"],
  KITCHEN: ["FOOD_ORDER"],
  DISPLAY: ["TABLE_UPDATE", "TIMER_TICK", "TIME_OVER", "WARNING", "DEVICE_STATE"],
  QR: ["TABLE_UPDATE"],
};

export function broadcast(message: SSEMessage): void {
  emitter.emit("sse", message);
}

export function subscribe(
  role: Role | "DISPLAY" | "QR",
  tableId: string | null,
  onMessage: (data: string) => void,
  onClose: () => void,
  branchId?: string | null
): () => void {
  const allowedTypes = ROLE_EVENTS[role] ?? [];

  const listener = (message: SSEMessage) => {
    if (!allowedTypes.includes(message.type)) return;
    if (tableId && message.tableId && message.tableId !== tableId) return;
    if (tableId && !message.tableId) return; // display only gets table-specific events
    if (branchId && message.branchId && message.branchId !== branchId) return;

    onMessage(`data: ${JSON.stringify(message)}\n\n`);
  };

  emitter.on("sse", listener);
  return () => {
    emitter.off("sse", listener);
    onClose();
  };
}

// Helpers for common broadcasts
export function broadcastTableUpdate(payload: unknown, tableId: string): void {
  broadcast({ type: "TABLE_UPDATE", payload, tableId });
}

export function broadcastTimerTick(payload: unknown, tableId: string): void {
  broadcast({ type: "TIMER_TICK", payload, tableId });
}

export function broadcastTimeOver(tableId: string, sessionId: string): void {
  broadcast({ type: "TIME_OVER", payload: { tableId, sessionId }, tableId });
}

export function broadcastWarning(tableId: string, remainingMs: number): void {
  broadcast({ type: "WARNING", payload: { tableId, remainingMs }, tableId });
}

export function broadcastDeviceState(tableId: string, lightState: string): void {
  broadcast({ type: "DEVICE_STATE", payload: { tableId, lightState }, tableId });
}

export function broadcastAlert(payload: unknown): void {
  broadcast({ type: "ALERT", payload });
}

export function broadcastFoodOrder(payload: unknown, branchId: string): void {
  broadcast({ type: "FOOD_ORDER", payload, branchId });
}
