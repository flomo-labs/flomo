import { notFound, redirect } from "next/navigation";
import { sectionsForRoles } from "@/domain/admin/sections";
import { loadRoles } from "@/app/_early-access/admin";

// /admin leva à primeira seção que o cargo permite.
export default async function AdminIndexPage() {
  const [first] = sectionsForRoles(await loadRoles());
  if (!first) notFound();
  redirect(first.href);
}
