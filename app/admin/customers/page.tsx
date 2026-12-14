import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { getSessionFromToken } from "@/lib/auth";
import { Role } from "@prisma/client";
import AdminCustomersView from "@/components/admin/AdminCustomersView";

export default async function AdminCustomersPage() {
  const cookieStore = await cookies();
  const token = cookieStore.get("ace_session")?.value;
  if (!token) redirect("/login");
  const auth = await getSessionFromToken(token);
  if (!auth || auth.user.role !== Role.SUPER_ADMIN) redirect("/login");
  return <AdminCustomersView adminName={auth.user.name} />;
}
