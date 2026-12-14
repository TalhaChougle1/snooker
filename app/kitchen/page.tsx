import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { Role } from "@prisma/client";
import { getSessionFromToken } from "@/lib/auth";
import KitchenBoard from "@/components/kitchen/KitchenBoard";

export default async function KitchenPage() {
  const token = (await cookies()).get("ace_session")?.value;
  if (!token) redirect("/login");
  const auth = await getSessionFromToken(token);
  if (!auth || (auth.user.role !== Role.KITCHEN && auth.user.role !== Role.SUPER_ADMIN && auth.user.role !== Role.STAFF)) redirect("/login");
  return <KitchenBoard restricted={auth.user.role === Role.KITCHEN} />;
}
