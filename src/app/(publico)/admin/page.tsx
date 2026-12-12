import { notFound, redirect } from "next/navigation";
import { loadStaffSections } from "@/app/_early-access/admin";

// /admin leva à primeira seção que o cargo permite.
export default async function AdminIndexPage() {
  const [first] = await loadStaffSections();
  if (!first) notFound();
  redirect(first.href);
}
