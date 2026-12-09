import { redirect } from "next/navigation";
import { requireUser } from "@/server/auth/session";

export default async function AdminHome() {
  await requireUser(["ADMIN"]);
  redirect("/admin/verifications");
}
