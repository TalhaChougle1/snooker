import { PrismaClient } from "@prisma/client";
import prisma from "./db";

export type AuditAction =
  | "LOGIN"
  | "LOGIN_FAILED"
  | "LOGOUT"
  | "LOGOUT_IDLE"
  | "STAFF_SWITCH"
  | "SESSION_START"
  | "SESSION_PAUSE"
  | "SESSION_RESUME"
  | "SESSION_END"
  | "SESSION_EXTEND"
  | "SESSION_VOID"
  | "PAYMENT_TAKEN"
  | "CREDIT_ISSUED"
  | "CREDIT_REPAYMENT"
  | "WRONG_CREDIT_PASSWORD"
  | "CREDIT_LOCKED"
  | "DISCOUNT_APPLIED"
  | "BOOKING_CREATED"
  | "BOOKING_CANCELLED"
  | "REFUND_PROCESSED"
  | "RATE_CHANGED"
  | "MANUAL_BILL_EDIT"
  | "ALERT_ACKNOWLEDGED"
  | "MEMBERSHIP_ASSIGNED"
  | "STAFF_CREATED"
  | "STAFF_PASSWORD_RESET"
  | "TABLE_STATUS_CHANGED"
  | "NO_DISCOUNT_SET"
  | "QR_TOKEN_ROTATED"
  | "QR_START_APPROVED"
  | "QR_START_REJECTED"
  | "QR_PAYMENT_APPROVED"
  | "QR_PAYMENT_REJECTED"
  | "FOOD_ORDER_CREATED"
  | "FOOD_ORDER_STATE_CHANGED"
  | "FOOD_ORDER_CANCELLED"
  | "FOOD_STOCK_DEDUCTED"
  | "FOOD_STOCK_RESTORED"
  | "MENU_ITEM_CHANGED"
  | "STOCK_ITEM_CHANGED"
  | "OFFER_CHANGED"
  | "OFFER_USED"
  | "STAMP_AWARDED"
  | "STAMP_REWARD_REDEEMED"
  | "CUSTOMER_PROFILE_UPDATED"
  | "STOCK_PURCHASE"
  | "STOCK_WASTAGE"
  | "STOCK_ADJUSTMENT"
  | "STAFF_ROLE_CHANGED"
  | "STAFF_DISABLED"
  | "ATTENDANCE_CHECK_IN"
  | "ATTENDANCE_CHECK_OUT"
  | "ATTENDANCE_LEAVE_MARKED"
  | "SALARY_RUN_CREATED"
  | "SALARY_SLIP_PAID"
  | "DAY_CLOSE"
  | "DAY_CLOSE_REOPEN";

// Fields that must never appear in audit before/after
const SENSITIVE_FIELDS = new Set([
  "passwordHash",
  "creditPasswordHash",
  "password",
  "creditPassword",
  "token",
  "sessionToken",
]);

function sanitize(obj: Record<string, unknown>): Record<string, unknown> {
  const clean: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (!SENSITIVE_FIELDS.has(k)) {
      clean[k] = v;
    }
  }
  return clean;
}

type WriteAuditParams = {
  actorId: string;
  action: AuditAction;
  branchId?: string;
  sessionId?: string;
  ipAddress?: string;
  userAgent?: string;
  before?: Record<string, unknown>;
  after?: Record<string, unknown>;
  tx?: Omit<PrismaClient, "$connect" | "$disconnect" | "$on" | "$transaction" | "$use" | "$extends">;
};

export async function writeAuditLog(params: WriteAuditParams): Promise<void> {
  const db = (params.tx as PrismaClient) ?? prisma;
  await db.auditLog.create({
    data: {
      actorId: params.actorId,
      branchId: params.branchId ?? null,
      action: params.action,
      sessionId: params.sessionId ?? null,
      ipAddress: params.ipAddress ?? null,
      userAgent: params.userAgent ?? null,
      before: params.before ? JSON.stringify(sanitize(params.before)) : null,
      after: params.after ? JSON.stringify(sanitize(params.after)) : null,
    },
  });
}
