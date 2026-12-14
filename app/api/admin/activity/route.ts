import { NextResponse } from "next/server";
import { Role } from "@prisma/client";
import prisma from "@/lib/db";
import { withAuth } from "@/lib/auth";
import { humaniseAuditDetail, formatIpLabel } from "@/lib/audit-format";

export const GET = withAuth(async (request) => {
  const { searchParams } = new URL(request.url);
  const staffId = searchParams.get("staffId") || undefined;
  const action = searchParams.get("action") || undefined;
  const q = (searchParams.get("q") ?? "").trim().toLowerCase();
  const fromStr = searchParams.get("from");
  const toStr = searchParams.get("to");
  const from = fromStr ? new Date(`${fromStr}T00:00:00+05:30`) : undefined;
  const to = toStr ? new Date(`${toStr}T23:59:59.999+05:30`) : undefined;
  const page = Math.max(1, parseInt(searchParams.get("page") ?? "1", 10) || 1);
  const pageSize = Math.min(100, Math.max(1, parseInt(searchParams.get("pageSize") ?? "25", 10) || 25));

  const where: Record<string, unknown> = {};
  if (staffId) where.actorId = staffId;
  if (action) where.action = action;
  if (from || to) {
    where.createdAt = {
      ...(from && !isNaN(from.getTime()) ? { gte: from } : {}),
      ...(to && !isNaN(to.getTime()) ? { lte: to } : {}),
    };
  }

  const [allMatching, staffList] = await Promise.all([
    prisma.auditLog.findMany({
      where,
      orderBy: { createdAt: "desc" },
      include: { actor: { select: { id: true, name: true, role: true } } },
    }),
    prisma.user.findMany({
      where: { role: { in: [Role.STAFF, Role.SUPER_ADMIN] } },
      select: { id: true, name: true, role: true },
      orderBy: { name: "asc" },
    }),
  ]);

  const enriched = allMatching.map((l) => {
    const detail = humaniseAuditDetail(l.action, l.after, l.before);
    const ipLabel = formatIpLabel(l.ipAddress);
    return { ...l, detail, ipLabel };
  });

  const filtered = q
    ? enriched.filter((l) =>
        l.detail.toLowerCase().includes(q) ||
        l.action.toLowerCase().includes(q) ||
        (l.actor?.name ?? "").toLowerCase().includes(q) ||
        l.ipLabel.toLowerCase().includes(q)
      )
    : enriched;

  const total = filtered.length;
  const paged = filtered.slice((page - 1) * pageSize, page * pageSize);

  return NextResponse.json({ logs: paged, total, page, pageSize, staffList });
}, [Role.SUPER_ADMIN]);
