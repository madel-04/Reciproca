// Password hashing with Node's built-in scrypt: no extra dependency, and slow enough on purpose.
// Stored as "scrypt$<N>$<r>$<p>$<salt>$<hash>" so the cost can be raised later without breaking
// passwords saved at the old cost.
import { randomBytes, scrypt as scryptCb, timingSafeEqual, type ScryptOptions } from "node:crypto";

const scrypt = (password: string, salt: Buffer, keylen: number, options: ScryptOptions) =>
  new Promise<Buffer>((resolve, reject) =>
    scryptCb(password, salt, keylen, options, (err, key) => (err ? reject(err) : resolve(key))),
  );

/** OWASP's minimum for scrypt: N = 2^17, r = 8, p = 1. maxmem must cover 128 · N · r bytes. */
const COST = { N: 2 ** 17, r: 8, p: 1 };
const KEY_LENGTH = 64;
const maxmemFor = (N: number, r: number) => 256 * N * r;

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const key = await scrypt(password, salt, KEY_LENGTH, { ...COST, maxmem: maxmemFor(COST.N, COST.r) });
  return ["scrypt", COST.N, COST.r, COST.p, salt.toString("base64url"), key.toString("base64url")].join("$");
}

/** true when `password` matches `stored`. A malformed `stored` is simply no match. */
export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [kind, n, r, p, salt, hash] = stored.split("$");
  if (kind !== "scrypt" || !salt || !hash) return false;
  const N = Number(n), R = Number(r), P = Number(p);
  if (![N, R, P].every(Number.isSafeInteger)) return false;
  const expected = Buffer.from(hash, "base64url");
  const key = await scrypt(password, Buffer.from(salt, "base64url"), expected.length, { N, r: R, p: P, maxmem: maxmemFor(N, R) });
  return key.length === expected.length && timingSafeEqual(key, expected);
}

/**
 * A real hash of a password nobody has, checked when the email is unknown, so a wrong email
 * takes as long as a wrong password and the log-in form can't be used to find who has an account.
 */
let decoy: Promise<string> | null = null;
export const decoyHash = () => (decoy ??= hashPassword(randomBytes(16).toString("hex")));
