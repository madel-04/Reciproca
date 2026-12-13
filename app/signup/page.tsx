import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthForm } from "@/components/account/auth-form";
import { currentAccount } from "@/lib/accounts/session";

export const metadata: Metadata = { title: "Create an account · Talent Universe" };

export default async function SignupPage(props: PageProps<"/signup">) {
  if (await currentAccount()) redirect("/profile");
  const { next } = await props.searchParams;
  return <AuthForm mode="signup" next={typeof next === "string" ? next : undefined} />;
}
