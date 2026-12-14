import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { Role } from "@prisma/client";
import { getSessionFromToken } from "@/lib/auth";
import CounterOrderView from "@/components/reception/CounterOrderView";

export default async function CounterOrdersPage() {
  const token = (await cookies()).get("ace_session")?.value;
  if (!token) redirect("/login");
  const auth = await getSessionFromToken(token);
  if (!auth || (auth.user.role !== Role.STAFF && auth.user.role !== Role.SUPER_ADMIN)) redirect("/login");
  return <CounterOrderView />;
}
