import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { getSessionFromToken } from "@/lib/auth";
import { Role } from "@prisma/client";
import AdminOffersView from "@/components/admin/AdminOffersView";

export default async function AdminOffersPage() {
  const token = (await cookies()).get("ace_session")?.value;
  if (!token) redirect("/login");
  const auth = await getSessionFromToken(token);
  if (!auth || auth.user.role !== Role.SUPER_ADMIN) redirect("/login");
  return <AdminOffersView adminName={auth.user.name} />;
}
