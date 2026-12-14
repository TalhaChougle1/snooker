export function formatIpLabel(ip?: string | null): string {
  if (!ip) return "Reception PC";
  const trimmed = ip.trim();
  if (
    trimmed === "::1" ||
    trimmed === "::ffff:127.0.0.1" ||
    trimmed === "127.0.0.1" ||
    trimmed === "localhost" ||
    trimmed === "unknown"
  ) {
    return "Reception PC";
  }
  return trimmed;
}

function formatINRShort(paise: number): string {
  const rupees = Math.abs(paise) / 100;
  return `₹${rupees.toLocaleString("en-IN", { maximumFractionDigits: 0 })}`;
}

function formatMode(mode?: string): string {
  if (!mode) return "";
  if (mode === "PER_FRAME") return "Per Frame";
  if (mode === "PER_MINUTE") return "Per Minute";
  if (mode === "PER_HOUR") return "Per Hour";
  return mode.replace(/_/g, " ");
}

function formatGame(game?: string): string {
  if (!game) return "";
  return game.charAt(0).toUpperCase() + game.slice(1).toLowerCase();
}

export function humaniseAuditDetail(
  action: string,
  afterRaw?: string | null,
  beforeRaw?: string | null
): string {
  let after: Record<string, unknown> = {};
  let before: Record<string, unknown> = {};
  try { if (afterRaw) after = JSON.parse(afterRaw); } catch { /* ignore */ }
  try { if (beforeRaw) before = JSON.parse(beforeRaw); } catch { /* ignore */ }

  const tableLabel =
    after.tableName ? String(after.tableName)
    : after.tableNumber ? `Table ${after.tableNumber}`
    : after.table ? String(after.table)
    : "";

  const amt = typeof after.amountPaise === "number"
    ? formatINRShort(after.amountPaise)
    : typeof after.repaidPaise === "number"
    ? formatINRShort(after.repaidPaise)
    : typeof after.refundPaise === "number"
    ? formatINRShort(after.refundPaise)
    : "";

  switch (action) {
    case "SESSION_START": {
      const parts = [tableLabel, formatGame(after.gameType as string), formatMode(after.billingMode as string)].filter(Boolean);
      if (amt) parts.push(amt);
      return parts.length > 0 ? parts.join(", ") : "Started table session";
    }
    case "SESSION_END": {
      const parts = [tableLabel, formatGame(after.gameType as string), amt].filter(Boolean);
      return parts.length > 0 ? parts.join(", ") : "Ended table session";
    }
    case "SESSION_PAUSE":
      return tableLabel ? `${tableLabel} paused` : "Session paused";
    case "SESSION_RESUME":
      return tableLabel ? `${tableLabel} resumed` : "Session resumed";
    case "SESSION_EXTEND": {
      const mins = after.addedMinutes ? `+${after.addedMinutes} min` : "Extended";
      return tableLabel ? `${tableLabel}, ${mins}` : `Extended ${mins}`;
    }
    case "SESSION_VOID":
      return `${tableLabel ? `${tableLabel} voided` : "Session voided"}${after.reason ? `: ${after.reason}` : ""}`;
    case "PAYMENT_TAKEN": {
      const method = after.method ? String(after.method) : "Cash";
      const suffix = tableLabel ? ` (${tableLabel})` : "";
      return amt ? `${amt} via ${method}${suffix}` : `Payment via ${method}${suffix}`;
    }
    case "CREDIT_ISSUED": {
      const cust = after.customerName ? ` to ${after.customerName}` : "";
      return amt ? `Credit ${amt}${cust}` : `Credit issued${cust}`;
    }
    case "CREDIT_REPAYMENT": {
      const cust = after.customerName ? ` from ${after.customerName}` : "";
      return amt ? `Repayment ${amt}${cust}` : `Repayment recorded${cust}`;
    }
    case "WRONG_CREDIT_PASSWORD":
      return after.attempt ? `Wrong credit password (attempt ${after.attempt}/3)` : "Wrong credit password entered";
    case "CREDIT_LOCKED":
      return "Credit actions locked for 15 minutes";
    case "BOOKING_CREATED": {
      const slot = after.slotStart
        ? new Date(String(after.slotStart)).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })
        : "";
      const parts = [tableLabel, after.customerName ? String(after.customerName) : "", slot].filter(Boolean);
      return parts.length > 0 ? parts.join(", ") : "Table slot booked";
    }
    case "BOOKING_CANCELLED":
      return amt ? `Cancelled · Refund ${amt}` : "Booking cancelled";
    case "REFUND_PROCESSED":
      return amt ? `Refunded ${amt}` : "Refund processed";
    case "RATE_CHANGED": {
      if (after.tier) return `Updated ${String(after.tier).toLowerCase()} membership tier`;
      if (before.frameRateSingles && after.frameRateSingles && before.frameRateSingles !== after.frameRateSingles) {
        return `Singles frame ${formatINRShort(Number(before.frameRateSingles))} → ${formatINRShort(Number(after.frameRateSingles))}`;
      }
      return "Rates & configuration updated";
    }
    case "MEMBERSHIP_ASSIGNED":
      return `${after.tier ?? "Membership"} assigned${after.customerName ? ` to ${after.customerName}` : ""}`;
    case "STAFF_CREATED":
      return `Added staff ${after.name ?? ""}`.trim();
    case "STAFF_PASSWORD_RESET":
      return `Reset password for ${after.name ?? "staff"}`;
    case "TABLE_STATUS_CHANGED":
      return `${tableLabel || "Table"} → ${String(after.status ?? "").toLowerCase()}`;
    case "ALERT_ACKNOWLEDGED":
      return after.alertType ? `Dismissed ${String(after.alertType).toLowerCase().replace(/_/g, " ")}` : "Alert acknowledged";
    case "LOGIN":
      return "Signed in at Reception PC";
    case "LOGOUT":
      return "Signed out";
    case "LOGOUT_IDLE":
      return "Signed out (idle timeout)";
    case "STAFF_SWITCH":
      return "Switched active terminal staff";
    case "LOGIN_FAILED":
      return after.email ? `Failed login for ${after.email}` : "Wrong password";
    default:
      if (after.reason) return String(after.reason);
      return action.replace(/_/g, " ").toLowerCase();
  }
}
