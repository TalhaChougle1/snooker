import prisma from "@/lib/db";

export async function allocateBillNumber(branchId: string | null) {
  if (!branchId) throw new Error("Branch is required for immutable bill numbering");
  const fiscalYear = new Date().getFullYear();
  return prisma.$transaction(async (tx) => {
    const sequence = await tx.billNumberSequence.upsert({
      where: { branchId_fiscalYear: { branchId, fiscalYear } },
      create: { branchId, fiscalYear, lastNumber: 1 },
      update: { lastNumber: { increment: 1 } },
      select: { lastNumber: true },
    });
    return `ACE-${fiscalYear}-${String(sequence.lastNumber).padStart(6, "0")}`;
  });
}

export async function allocateCreditNoteNumber(branchId: string | null) {
  if (!branchId) throw new Error("Branch is required for credit-note numbering");
  const fiscalYear = new Date().getFullYear();
  return prisma.$transaction(async (tx) => {
    const sequence = await tx.billNumberSequence.upsert({
      where: { branchId_fiscalYear: { branchId, fiscalYear } },
      create: { branchId, fiscalYear, lastNumber: 1 },
      update: { lastNumber: { increment: 1 } },
      select: { lastNumber: true },
    });
    return `ACE-CN-${fiscalYear}-${String(sequence.lastNumber).padStart(6, "0")}`;
  });
}
