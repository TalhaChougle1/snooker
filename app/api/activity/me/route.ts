import { NextRequest, NextResponse } from "next/server";
import { Role } from "@prisma/client";
import prisma from "@/lib/db";
import { withAuth } from "@/lib/auth";

/**
 * Staff can only fetch their own activity logs.
 * Server-side enforces actorId === session.user.id — cannot be overridden by the client.
 */
export const GET = withAuth(async (request, auth) => {
  const { searchParams } = new URL(request.url);

  // If a staffId param is supplied and it differs from the authenticated user → 403
  const requestedId = searchParams.get("staffId");
  if (requestedId && requestedId !== auth.user.id) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const page = parseInt(searchParams.get("page") ?? "1", 10);
  const pageSize = Math.min(parseInt(searchParams.get("pageSize") ?? "50", 10), 100);

  const [logs, total] = await Promise.all([
    prisma.auditLog.findMany({
      where: { actorId: auth.user.id }, // always scoped to self
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.auditLog.count({ where: { actorId: auth.user.id } }),
  ]);

  return NextResponse.json({ logs, total, page, pageSize });
}, [Role.STAFF, Role.SUPER_ADMIN]);
