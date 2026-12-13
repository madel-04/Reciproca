// The log-in cookie. Server only: pages read it, Server Actions set and clear it.
import { cache } from "react";
import { cookies } from "next/headers";
import { accountForToken, accountsDb, createSession, deleteSession, type Account } from "./store";

const COOKIE = "tu_session";

/** Who is logged in on this request, or null. Checked against the db every time, not just the cookie. */
export const currentAccount = cache(async (): Promise<Account | null> => {
  const token = (await cookies()).get(COOKIE)?.value;
  return accountForToken(accountsDb(), token);
});

export async function startSession(accountId: string) {
  const { token, expiresAt } = createSession(accountsDb(), accountId);
  (await cookies()).set(COOKIE, token, {
    httpOnly: true, // page scripts can't read it
    secure: process.env.NODE_ENV === "production", // http://localhost in dev
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  });
}

export async function endSession() {
  const store = await cookies();
  const token = store.get(COOKIE)?.value;
  if (token) deleteSession(accountsDb(), token);
  store.delete(COOKIE);
}
