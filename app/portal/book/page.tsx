import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { getSessionFromToken } from "@/lib/auth";
import { Role } from "@prisma/client";
import prisma from "@/lib/db";
import CustomerBookClient from "@/components/CustomerBookClient";

export default async function CustomerBookPage() {
  const cookieStore = await cookies();
  const token = cookieStore.get("ace_session")?.value;
  if (!token) redirect("/login");
  const auth = await getSessionFromToken(token);
  if (!auth || auth.user.role !== Role.CUSTOMER) redirect("/login");

  const tables = await prisma.table.findMany({
    where: { status: { not: "MAINTENANCE" } },
    orderBy: { number: "asc" },
    select: { id: true, number: true, name: true },
  });

  return <CustomerBookClient userId={auth.user.id} tables={tables} />;
}
