import { NextResponse } from "next/server";
import { z } from "zod";
import { Role, TaxMode } from "@prisma/client";
import prisma from "@/lib/db";
import { withAuth } from "@/lib/auth";
import { assertBranchAccess } from "@/lib/branches";

const logoSchema = z.string().max(500).refine(v => v === "" || /^\/uploads\/branches\/[a-zA-Z0-9_-]+\/logo\.(png|jpg|jpeg|webp)$/i.test(v), "Unsafe logo path");
const schema = z.object({
  branchId: z.string().optional(),
  name: z.string().trim().min(1).max(120),
  address: z.string().max(500).optional(),
  phone: z.string().max(30).optional(),
  gstin: z.string().max(30).optional(),
  logoPath: logoSchema.optional().default(""),
  brandAccent: z.string().regex(/^#[0-9A-Fa-f]{6}$/),
  invoiceFooter: z.string().max(500).optional(),
  gstTablePct: z.number().int().min(0).max(100),
  gstFoodPct: z.number().int().min(0).max(100),
  taxMode: z.nativeEnum(TaxMode),
});

export const GET = withAuth(async (request, auth) => {
  const branchId = request.cookies.get("ace_branch")?.value;
  const selected = auth.user.role === Role.SUPER_ADMIN && branchId && branchId !== "all"
    ? branchId
    : auth.user.branchId;
  if (!selected) return NextResponse.json({ error: "Branch selection required" }, { status: 400 });
  const profile = await prisma.clubProfile.findUnique({ where: { branchId: selected } });
  return NextResponse.json(profile);
}, [Role.SUPER_ADMIN, Role.STAFF]);

export const PUT = withAuth(async (request, auth) => {
  const body = await request.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid club settings" }, { status: 400 });
  const selectedCookie = request.cookies.get("ace_branch")?.value;
  const branchId = parsed.data.branchId
    ?? (selectedCookie && selectedCookie !== "all" ? selectedCookie : auth.user.branchId);
  if (!branchId || !(await assertBranchAccess(request, auth, branchId))) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const profile = await prisma.clubProfile.upsert({
    where: { branchId },
    update: { ...parsed.data, branchId: undefined },
    create: { ...parsed.data, branchId },
  });
  return NextResponse.json(profile);
}, [Role.SUPER_ADMIN]);
