import { getServerOwnerSession } from "@/server/auth";
import RegistrationForm from "./registration-form";

export const dynamic = "force-dynamic";

export default async function RegisterPage() {
  const session = await getServerOwnerSession();
  const pendingEmail = session && !session.emailVerified ? session.email : undefined;
  return <RegistrationForm {...(pendingEmail ? { pendingEmail } : {})} />;
}
