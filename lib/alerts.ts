import prisma from "./db";
import { AlertType } from "@prisma/client";
import { broadcastAlert } from "./sse";

export async function createAlert(
  type: AlertType,
  message: string,
  relatedId?: string,
  userId?: string
): Promise<void> {
  const alert = await prisma.alert.create({
    data: { type, message, relatedId: relatedId ?? null, userId: userId ?? null },
  });
  broadcastAlert({ id: alert.id, type, message, relatedId, createdAt: alert.createdAt });
}
