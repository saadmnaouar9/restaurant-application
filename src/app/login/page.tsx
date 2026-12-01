import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { homeFor } from "@/lib/perms";
import { LoginForm } from "./form";

export default async function LoginPage() {
  const s = await getSession();
  if (s) redirect(homeFor(s.role));
  return <LoginForm />;
}
