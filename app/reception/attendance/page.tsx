import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { getSessionFromToken } from "@/lib/auth";
import { Role } from "@prisma/client";
import StaffAttendanceView from "@/components/reception/StaffAttendanceView";

export default async function StaffAttendancePage() {
  const store = await cookies();
  const token = store.get("ace_session")?.value;
  if (!token) redirect("/login");
  const auth = await getSessionFromToken(token);
  if (!auth || (auth.user.role !== Role.STAFF && auth.user.role !== Role.KITCHEN)) redirect("/login");
  return <StaffAttendanceView staffName={auth.user.name} />;
}
