import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { getSessionFromToken } from "@/lib/auth";
import { Role } from "@prisma/client";
import ReceptionGrid from "@/components/tables/ReceptionGrid";

export default async function ReceptionPage() {
  const cookieStore = await cookies();
  const token = cookieStore.get("ace_session")?.value;
  if (!token) redirect("/login");
  const auth = await getSessionFromToken(token);
  if (!auth || (auth.user.role !== Role.STAFF && auth.user.role !== Role.SUPER_ADMIN)) redirect("/login");

  return <ReceptionGrid staffName={auth.user.name} />;
}
