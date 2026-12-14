import { NextResponse } from "next/server";
import { Role } from "@prisma/client";
import prisma from "@/lib/db";
import { withAuth } from "@/lib/auth";

export const GET = withAuth(async () => {
  const alerts = await prisma.alert.findMany({
    where: { acknowledgedAt: null },
    orderBy: { createdAt: "desc" },
    take: 20,
  });
  return NextResponse.json(alerts);
}, [Role.SUPER_ADMIN]);
