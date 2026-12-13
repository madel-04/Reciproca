import { TalentUniverse } from "@/components/talent-universe";
import type { MyProfile } from "@/lib/accounts/fill";
import { currentAccount } from "@/lib/accounts/session";
import { accountsDb, getProfile } from "@/lib/accounts/store";
import { novaConfigured } from "@/lib/nova-mcp";

export default async function Home() {
  // Who's logged in: their name for the header, and the parts of their profile that can answer
  // the first two questions. Their own data, to their own browser; nothing else goes.
  const account = await currentAccount();
  const profile = account ? getProfile(accountsDb(), account.id) : null;
  const name = account ? (profile?.name ?? account.email) : null;
  const myProfile: MyProfile | null = account
    ? {
        headline: profile?.headline ?? "",
        city: profile?.city ?? "",
        sector: profile?.sector ?? "",
        about: profile?.about ?? "",
        skills: profile?.skills ?? [],
        canHelpWith: profile?.canHelpWith ?? [],
        goals: profile?.goals ?? [],
      }
    : null;
  // Read on the server: the Universe loading copy only mentions Nova when the live search is set up.
  return <TalentUniverse novaLive={novaConfigured()} accountName={name} myProfile={myProfile} />;
}
