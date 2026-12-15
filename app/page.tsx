import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { getSessionFromToken } from "@/lib/auth";

export default async function Home() {
  const cookieStore = await cookies();
  const token = cookieStore.get("ace_session")?.value;
  if (token) {
    const auth = await getSessionFromToken(token);
    if (auth) {
      if (auth.user.role === "SUPER_ADMIN") redirect("/admin");
      if (auth.user.role === "STAFF")       redirect("/reception");
      if (auth.user.role === "KITCHEN")     redirect("/kitchen");
      if (auth.user.role === "CUSTOMER")    redirect("/portal");
    }
  }
  redirect("/login");
}
