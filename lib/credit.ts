import prisma from "./db";
import { writeAuditLog } from "./audit";

export class CreditLimitExceededError extends Error {
  constructor(public readonly limitPaise: number, public readonly currentPaise: number, public readonly requestedPaise: number) {
    super(`Credit limit exceeded. Outstanding: ₹${currentPaise/100}, Limit: ₹${limitPaise/100}, Requested: ₹${requestedPaise/100}`);
    this.name = "CreditLimitExceededError";
  }
}

export class CreditLockedError extends Error {
  constructor(public readonly lockedUntil: Date) {
    super(`Credit actions locked until ${lockedUntil.toISOString()}`);
    this.name = "CreditLockedError";
  }
}

export async function getCustomerBalance(customerId: string): Promise<number> {
  const entries = await prisma.creditEntry.findMany({ where: { customerId } });
  return entries.reduce((sum, e) => sum + e.amountPaise, 0);
}

export async function issueCredit(params: {
  customerId: string;
  staffId: string;
  amountPaise: number;
  reason: string;
  sessionId?: string;
  phone: string;
}): Promise<{ id: string; runningBalancePaise: number }> {
  return await prisma.$transaction(async (tx) => {
    // Get current balance with a lock (serialised in SQLite)
    const entries = await tx.creditEntry.findMany({ where: { customerId: params.customerId } });
    const currentBalance = entries.reduce((sum, e) => sum + e.amountPaise, 0);

    // Get limit from active rate config
    const rateConfig = await tx.rateConfig.findFirst({ where: { isActive: true } });
    const limitPaise = rateConfig?.creditLimitPaise ?? 200_000;

    if (currentBalance + params.amountPaise > limitPaise) {
      throw new CreditLimitExceededError(limitPaise, currentBalance, params.amountPaise);
    }

    const newBalance = currentBalance + params.amountPaise;
    const entry = await tx.creditEntry.create({
      data: {
        customerId: params.customerId,
        staffId: params.staffId,
        sessionId: params.sessionId ?? null,
        amountPaise: params.amountPaise,
        reason: params.reason,
        phone: params.phone,
        runningBalancePaise: newBalance,
      },
    });

    // Write audit within same transaction
    await tx.auditLog.create({
      data: {
        actorId: params.staffId,
        action: "CREDIT_ISSUED",
        sessionId: params.sessionId ?? null,
        after: JSON.stringify({
          customerId: params.customerId,
          amountPaise: params.amountPaise,
          newBalance,
          reason: params.reason,
        }),
      },
    });

    // Alert if near limit (90%)
    if (newBalance >= limitPaise * 0.9) {
      await tx.alert.create({
        data: {
          type: "CREDIT_NEAR_LIMIT",
          message: `Customer credit balance ₹${newBalance / 100} is near the ₹${limitPaise / 100} limit`,
          relatedId: params.customerId,
          userId: null,
        },
      });
    }

    return { id: entry.id, runningBalancePaise: newBalance };
  });
}

export async function recordRepayment(params: {
  customerId: string;
  staffId: string;
  amountPaise: number;
  reason: string;
  sessionId?: string;
  phone: string;
}): Promise<{ id: string; runningBalancePaise: number }> {
  return await prisma.$transaction(async (tx) => {
    const entries = await tx.creditEntry.findMany({ where: { customerId: params.customerId } });
    const currentBalance = entries.reduce((sum, e) => sum + e.amountPaise, 0);
    const newBalance = currentBalance - params.amountPaise;

    const entry = await tx.creditEntry.create({
      data: {
        customerId: params.customerId,
        staffId: params.staffId,
        sessionId: params.sessionId ?? null,
        amountPaise: -params.amountPaise, // negative = repayment
        reason: params.reason,
        phone: params.phone,
        runningBalancePaise: newBalance,
      },
    });

    await tx.auditLog.create({
      data: {
        actorId: params.staffId,
        action: "CREDIT_REPAYMENT",
        sessionId: params.sessionId ?? null,
        after: JSON.stringify({
          customerId: params.customerId,
          repaidPaise: params.amountPaise,
          newBalance,
        }),
      },
    });

    return { id: entry.id, runningBalancePaise: newBalance };
  });
}
