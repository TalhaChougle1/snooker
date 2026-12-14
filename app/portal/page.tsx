import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { getSessionFromToken } from "@/lib/auth";
import { Role } from "@prisma/client";
import CustomerPortal from "@/components/CustomerPortal";

export default async function PortalPage() {
  const cookieStore = await cookies();
  const token = cookieStore.get("ace_session")?.value;
  if (!token) redirect("/login");
  const auth = await getSessionFromToken(token);
  if (!auth || auth.user.role !== Role.CUSTOMER) redirect("/login");
  return <CustomerPortal userId={auth.user.id} userName={auth.user.name} />;
}


