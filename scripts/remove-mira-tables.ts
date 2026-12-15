import "dotenv/config";
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import { PrismaClient } from "@prisma/client";

const adapter = new PrismaBetterSqlite3({ url: process.env.DATABASE_URL ?? "file:./prisma/dev.db" });
const prisma = new PrismaClient({ adapter });

async function main() {
  // Find all Mira Road tables
  const miraTables = await prisma.table.findMany({ where: { branchId: "branch-mira-road" } });
  const ids = miraTables.map(t => t.id);
  console.log("Removing Mira Road tables:", miraTables.map(t => t.name).join(", "));

  if (ids.length) {
    // Delete related records first
    await prisma.tableQrToken.deleteMany({ where: { tableId: { in: ids } } });
    await prisma.publicStartRequest.deleteMany({ where: { tableId: { in: ids } } });
    await prisma.qrPaymentRequest.deleteMany({ where: { tableId: { in: ids } } });
    await prisma.booking.deleteMany({ where: { tableId: { in: ids } } });
    await prisma.tableSession.deleteMany({ where: { tableId: { in: ids } } });
    await prisma.table.deleteMany({ where: { id: { in: ids } } });
    console.log(`Deleted ${ids.length} tables`);
  }

  // Reassign any Mira Road staff to Bhayandar
  const moved = await prisma.user.updateMany({
    where: { branchId: "branch-mira-road" },
    data: { branchId: "branch-bhayandar" },
  });
  if (moved.count) console.log(`Reassigned ${moved.count} staff to Bhayandar`);

  // Verify what's left
  const remaining = await prisma.table.findMany({ orderBy: { number: "asc" } });
  console.log("\nRemaining tables:");
  remaining.forEach(t => console.log(`  ${t.name} (${t.type}) — ${t.status}`));
}

main().catch(console.error).finally(() => prisma.$disconnect());
