import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ProfileForm } from "@/components/account/profile-form";
import { cvInfo } from "@/lib/accounts/cv";
import { PERSONA_CHOICES } from "@/lib/accounts/persona";
import { currentAccount } from "@/lib/accounts/session";
import { accountsDb, getProfile } from "@/lib/accounts/store";

export const metadata: Metadata = { title: "Your profile · Talent Universe" };

export default async function ProfilePage() {
  const account = await currentAccount();
  if (!account) redirect("/login?next=/profile");
  const profile = getProfile(accountsDb(), account.id);
  if (!profile) redirect("/login?next=/profile");
  // Only what the form shows: not the account id, the password hash or the session.
  const { email, name, headline, city, sector, about, skills, canHelpWith, goals, linkedin, personaId } = profile;
  return (
    <ProfileForm
      email={email}
      profile={{ name, headline, city, sector, about, skills, canHelpWith, goals, linkedin, personaId }}
      personas={PERSONA_CHOICES}
      cv={cvInfo(accountsDb(), account.id)}
    />
  );
}
