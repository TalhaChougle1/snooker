import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { Role } from "@prisma/client";
import prisma from "@/lib/db";
import { getSessionFromToken } from "@/lib/auth";

export default async function KotPrintPage({ params }: { params: Promise<{ id: string }> }) {
  const token = (await cookies()).get("ace_session")?.value;
  if (!token) redirect("/login");
  const auth = await getSessionFromToken(token);
  if (!auth || (auth.user.role !== Role.KITCHEN && auth.user.role !== Role.STAFF && auth.user.role !== Role.SUPER_ADMIN)) redirect("/login");
  const { id } = await params;
  const kot = await prisma.kot.findUnique({ where: { id }, include: { order: { include: { lines: true } } } });
  if (!kot || (auth.user.role !== Role.SUPER_ADMIN && kot.branchId !== auth.user.branchId)) redirect("/kitchen");
  return <main className="mx-auto max-w-sm p-6 text-black"><article className="font-mono"><h1 className="text-center text-2xl font-bold">KITCHEN ORDER</h1><p className="mt-3">KOT: {kot.kotNumber}</p><p>Time: {kot.createdAt.toLocaleString("en-IN")}</p><hr className="my-3 border-black"/><ul>{kot.order.lines.map(line => <li key={line.id} className="py-1 text-lg">{line.quantity} × {line.nameSnapshot}</li>)}</ul>{kot.order.note && <p className="mt-3">Note: {kot.order.note}</p>}<hr className="my-3 border-black"/><p className="mt-4 text-center print:hidden">Use browser Print (Ctrl+P)</p></article></main>;
}
