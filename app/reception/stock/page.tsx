import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { getSessionFromToken } from "@/lib/auth";
import { Role } from "@prisma/client";
import StockView from "@/components/operations/StockView";

export default async function ReceptionStockPage() {
  const cookieStore = await cookies();
  const token = cookieStore.get("ace_session")?.value;
  if (!token) redirect("/login");
  const auth = await getSessionFromToken(token);
  if (!auth || (auth.user.role !== Role.STAFF && auth.user.role !== Role.SUPER_ADMIN)) redirect("/login");
  return (
    <main className="mx-auto max-w-7xl p-4 md:p-8">
      <h1 className="mb-6 text-2xl font-bold">Inventory</h1>
      <StockView isAdmin={auth.user.role === Role.SUPER_ADMIN} />
    </main>
  );
}
