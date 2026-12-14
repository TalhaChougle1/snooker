import prisma from "@/lib/db";
import { hashQrToken, verifyQrToken } from "@/lib/qr";

export async function resolvePublicTable(token: string) {
  const signed = verifyQrToken(token);
  if (!signed) return null;
  const record = await prisma.tableQrToken.findUnique({
    where: { tokenHash: hashQrToken(token) },
    include: { table: true },
  });
  if (!record || record.revokedAt || record.nonce !== signed.nonce || record.tableId !== signed.tableId) return null;
  if (record.table.branchId !== record.branchId) return null;
  return record;
}
