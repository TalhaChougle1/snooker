import { describe, it, expect } from "vitest";
import { formatIpLabel, humaniseAuditDetail } from "../../lib/audit-format";

describe("audit-format", () => {
  it("maps loopback IPs to Reception PC", () => {
    expect(formatIpLabel("::1")).toBe("Reception PC");
    expect(formatIpLabel("127.0.0.1")).toBe("Reception PC");
    expect(formatIpLabel("::ffff:127.0.0.1")).toBe("Reception PC");
    expect(formatIpLabel(null)).toBe("Reception PC");
    expect(formatIpLabel("192.168.1.12")).toBe("192.168.1.12");
  });

  it("humanises SESSION_START, PAYMENT_TAKEN, CREDIT_ISSUED", () => {
    expect(
      humaniseAuditDetail("SESSION_START", JSON.stringify({ tableNumber: 2, gameType: "SINGLES", billingMode: "PER_FRAME", amountPaise: 8000 }))
    ).toBe("Table 2, Singles, Per Frame, ₹80");

    expect(
      humaniseAuditDetail("CREDIT_ISSUED", JSON.stringify({ customerName: "Charlie Menon", amountPaise: 50000 }))
    ).toBe("Credit ₹500 to Charlie Menon");

    expect(
      humaniseAuditDetail("PAYMENT_TAKEN", JSON.stringify({ amountPaise: 15000, method: "UPI", tableNumber: 3 }))
    ).toBe("₹150 via UPI (Table 3)");
  });
});
