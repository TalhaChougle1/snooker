import { NextResponse } from "next/server";
import { z } from "zod";
import { OfferKind, OfferApplicability, MembershipTier, Role } from "@prisma/client";
import prisma from "@/lib/db";
import { withAuth } from "@/lib/auth";
import { assertBranchAccess } from "@/lib/branches";
import { writeAuditLog } from "@/lib/audit";

const schema = z.object({
  id: z.string().optional(),
  name: z.string().min(1),
  kind: z.nativeEnum(OfferKind),
  percentage: z.number().int().min(0).max(100).default(0),
  valuePaise: z.number().int().min(0).default(0),
  applicability: z.nativeEnum(OfferApplicability),
  weekdays: z.array(z.number().int().min(0).max(6)).default([0,1,2,3,4,5,6]),
  startTime: z.string().nullable().optional(),
  endTime: z.string().nullable().optional(),
  minTier: z.nativeEnum(MembershipTier).default(MembershipTier.NONE),
  usageLimit: z.number().int().positive().nullable().optional(),
  perCustomerLimit: z.number().int().positive().nullable().optional(),
  couponCode: z.string().nullable().optional(),
  validFrom: z.string(),
  validUntil: z.string(),
  isActive: z.boolean().default(true),
});

export const GET = withAuth(async (request, auth) => {
  const { searchParams } = new URL(request.url);
  const branchId = searchParams.get("branchId") ?? auth.user.branchId;
  if (!(await assertBranchAccess(request, auth, branchId))) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const offers = await prisma.offer.findMany({
    where: branchId ? { branchId } : auth.user.role === Role.SUPER_ADMIN ? {} : { branchId: "__none__" },
    orderBy: { createdAt: "desc" },
  });
  return NextResponse.json(offers);
}, [Role.STAFF, Role.SUPER_ADMIN, Role.CUSTOMER]);

export const POST = withAuth(async (request, auth) => {
  if (auth.user.role !== Role.SUPER_ADMIN) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid body" }, { status: 400 }); }
  const parsed = schema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  const data = parsed.data;
  const { searchParams } = new URL(request.url);
  const branchId = searchParams.get("branchId") ?? auth.user.branchId;
  if (!branchId) return NextResponse.json({ error: "Branch required" }, { status: 400 });
  if (!(await assertBranchAccess(request, auth, branchId))) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const common = {
    name: data.name,
    kind: data.kind,
    percentage: data.percentage,
    valuePaise: data.valuePaise,
    applicability: data.applicability,
    weekdaysJson: JSON.stringify(data.weekdays),
    startTime: data.startTime ?? null,
    endTime: data.endTime ?? null,
    minTier: data.minTier,
    usageLimit: data.usageLimit ?? null,
    perCustomerLimit: data.perCustomerLimit ?? null,
    couponCode: data.couponCode?.trim() || null,
    validFrom: new Date(data.validFrom),
    validUntil: new Date(data.validUntil),
    isActive: data.isActive,
  };
  const offer = data.id
    ? await prisma.offer.update({ where: { id: data.id }, data: common })
    : await prisma.offer.create({ data: { ...common, branchId } });
  await writeAuditLog({ actorId: auth.user.id, action: "OFFER_CHANGED", after: { offerId: offer.id, name: offer.name, branchId } });
  return NextResponse.json(offer, { status: data.id ? 200 : 201 });
}, [Role.SUPER_ADMIN]);
