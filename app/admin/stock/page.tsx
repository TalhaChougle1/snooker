import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { getSessionFromToken } from "@/lib/auth";
import { Role } from "@prisma/client";
import AdminShell from "@/components/admin/AdminShell";
import StockView from "@/components/operations/StockView";

export default async function AdminStockPage() {
  const cookieStore = await cookies();
  const token = cookieStore.get("ace_session")?.value;
  if (!token) redirect("/login");
  const auth = await getSessionFromToken(token);
  if (!auth || auth.user.role !== Role.SUPER_ADMIN) redirect("/login");
  return (
    <AdminShell adminName={auth.user.name} title="Inventory" subtitle="Stock, suppliers, purchasing and reconciliation">
      <StockView isAdmin />
    </AdminShell>
  );
}
