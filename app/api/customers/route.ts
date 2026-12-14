import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { Role, MembershipTier } from "@prisma/client";
import argon2 from "argon2";
import prisma from "@/lib/db";
import { withAuth } from "@/lib/auth";
import { getCustomerBalance } from "@/lib/credit";

export const GET = withAuth(async (request, auth) => {
  const { searchParams } = new URL(request.url);
  const q = searchParams.get("q") ?? "";
  const tier = searchParams.get("tier");
  const tag = searchParams.get("tag");
  const duesOnly = searchParams.get("dues") === "1";
  const authContext = auth;

  const customers = await prisma.user.findMany({
    where: {
      role: "CUSTOMER",
      OR: q ? [{ name: { contains: q } }, { email: { contains: q } }, { phone: { contains: q } }] : undefined,
      membership: tier && Object.values(MembershipTier).includes(tier as MembershipTier) ? { tier: tier as MembershipTier } : undefined,
      ...(authContext.user.role === Role.STAFF ? { customerSessions: { some: { branchId: authContext.user.branchId } } } : {}),
    },
    select: { id: true, name: true, email: true, phone: true, createdAt: true, membership: true, noDiscount: true, tagsJson: true, notes: true, lastVisitAt: true, totalVisits: true, totalSpendPaise: true },
    orderBy: { name: "asc" },
  });

  // Add credit badge info
  const result = await Promise.all(customers.map(async (c) => {
    const creditBalance = await getCustomerBalance(c.id);
    let tags: string[] = [];
    try { tags = JSON.parse(c.tagsJson); } catch {}
    return { ...c, tags, creditBalancePaise: creditBalance, hasDues: creditBalance > 0 };
  }));

  const filtered = result.filter((customer) =>
    (!tag || customer.tags.some((item) => item.toLowerCase() === tag.toLowerCase())) &&
    (!duesOnly || customer.hasDues)
  );
  return NextResponse.json(filtered);
}, [Role.STAFF, Role.SUPER_ADMIN]);

const createSchema = z.object({
  name: z.string().min(1),
  email: z.string().email(),
  phone: z.string().optional(),
  password: z.string().min(6),
});

export const POST = withAuth(async (request) => {
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid body" }, { status: 400 }); }

  const parsed = createSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

  const { name, email, phone, password } = parsed.data;
  const passwordHash = await argon2.hash(password);

  const customer = await prisma.user.create({
    data: { name, email, phone, role: "CUSTOMER", passwordHash },
    select: { id: true, name: true, email: true, phone: true, role: true, createdAt: true },
  });

  return NextResponse.json(customer, { status: 201 });
}, [Role.STAFF, Role.SUPER_ADMIN]);
