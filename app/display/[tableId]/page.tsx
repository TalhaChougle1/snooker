import prisma from "@/lib/db";
import { computeTimerState } from "@/lib/timer";
import TableDisplayClient from "@/components/tables/TableDisplayClient";

export const dynamic = "force-dynamic";

export default async function TableDisplayPage({ params }: { params: Promise<{ tableId: string }> }) {
  const { tableId } = await params;

  const table = await prisma.table.findUnique({
    where: { id: tableId },
    include: {
      sessions: {
        where: { endedAt: null, isVoided: false },
        take: 1,
        orderBy: { startedAt: "desc" },
        include: { rateSnapshot: true },
      },
    },
  });

  if (!table) {
    return <TableDisplayClient initialTable={null} />;
  }

  const session = table.sessions[0] ?? null;
  const timerState = session ? computeTimerState(session, new Date()) : null;

  return (
    <TableDisplayClient
      initialTable={{
        id: table.id,
        number: table.number,
        name: table.name,
        type: table.type,
        status: table.status,
        billingMode: session?.billingMode ?? null,
        timerState,
      }}
    />
  );
}
