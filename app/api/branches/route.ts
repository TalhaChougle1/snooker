import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { Role } from "@prisma/client";
import prisma from "@/lib/db";
import { withAuth } from "@/lib/auth";
import { ALL_BRANCHES, BRANCH_COOKIE } from "@/lib/branches";

export const GET = withAuth(async () => {
  const branches = await prisma.branch.findMany({ where: { isActive: true }, orderBy: { name: "asc" } });
  return NextResponse.json(branches);
}, [Role.SUPER_ADMIN, Role.STAFF]);

export async function POST(request: NextRequest) {
  return switchBranch(request);
}

async function switchBranch(request: NextRequest) {
  const auth = await import("@/lib/auth").then(m => m.getSessionFromRequest(request));
  if (!auth) return NextResponse.json({ error: "Unauthorised" }, { status: 401 });
  if (auth.user.role !== Role.SUPER_ADMIN) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const parsed = z.object({ branchId: z.string() }).safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid branch" }, { status: 400 });
  if (parsed.data.branchId !== ALL_BRANCHES) {
    const branch = await prisma.branch.findUnique({ where: { id: parsed.data.branchId } });
    if (!branch) return NextResponse.json({ error: "Branch not found" }, { status: 404 });
  }
  const response = NextResponse.json({ branchId: parsed.data.branchId });
  response.cookies.set(BRANCH_COOKIE, parsed.data.branchId, {
    httpOnly: false, // must be readable by JS (BranchSwitcher reads via document.cookie)
    sameSite: "strict",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
  return response;
}
