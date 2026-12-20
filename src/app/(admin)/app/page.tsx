import { redirect } from "next/navigation";
import { getServerOwnerSession } from "@/server/auth";

export const dynamic = "force-dynamic";

export default async function OwnerAppIndexPage() {
  const session = await getServerOwnerSession();
  if (!session) redirect("/auth/a02-access");
  if (!session.companyId) redirect("/app/a03-setup");
  redirect("/app/a05-overview");
}
