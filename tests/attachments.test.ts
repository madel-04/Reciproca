import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import Anthropic from "@anthropic-ai/sdk";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { addFiles, filesError, MAX_TOTAL_BYTES } from "@/lib/attachments";

const fake = vi.hoisted(() => ({ requests: [] as { system: string; user: string; documents?: string[] }[], failWith: null as Error | null }));
vi.mock("@/lib/claude", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/claude")>()),
  hasApiKey: () => true,
  streamJSON: vi.fn(async (_schema: unknown, opts: { system: string; user: string; documents?: string[] }) => {
    fake.requests.push(opts);
    if (fake.failWith) throw fake.failWith;
    return { gaps: [{ type: "people", title: "A gap from the CV", why: "Because." }], overlooked: "You might be overlooking X." };
  }),
  askJSON: vi.fn(async (_schema: unknown, opts: { user: string }) => ({ translations: JSON.parse(opts.user).texts.map((t: string) => `fr ${t}`) })),
}));
const { withDocuments } = await import("@/lib/claude");
const { clearMemoryCache } = await import("@/lib/cache");
const { api, FilesError } = await import("@/lib/api-client");
const { translateTexts } = await import("@/lib/translate");
const { POST } = await import("@/app/api/gaps/route");

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "attachments-"));
const onDisk = () => fs.readdirSync(tmp);
beforeEach(() => {
  process.env.API_CACHE_DIR = tmp;
  onDisk().forEach((f) => fs.rmSync(path.join(tmp, f)));
  clearMemoryCache();
  Object.assign(fake, { requests: [], failWith: null });
  vi.spyOn(console, "error").mockImplementation(() => {});
  // The browser's fetch goes straight to the route, through a real form.
  vi.stubGlobal("fetch", (url: string, init: RequestInit) => POST(new Request(`http://x${url}`, init)));
});
afterAll(() => {
  vi.unstubAllGlobals();
  delete process.env.API_CACHE_DIR;
  fs.rmSync(tmp, { recursive: true, force: true });
});

const pdf = (text = "cv", name = "cv.pdf") => new File([`%PDF-1.7\n${text}`], name, { type: "application/pdf" });
const sized = (name: string, size: number, type = "application/pdf") => ({ name, size, type });
const ask = (files: File[], have = "") => api.gaps({ goal: "Teach", have, personaId: null, files });

describe("addFiles", () => {
  it("keeps what fits and names what doesn't, by reason", () => {
    const { files, rejected } = addFiles(
      [sized("a.pdf", 10)],
      [sized("photo.png", 10, "image/png"), sized("big.pdf", MAX_TOTAL_BYTES), sized("b.pdf", 10), sized("c.pdf", 10, ""), sized("d.pdf", 10)],
    );
    expect(files.map((f) => f.name)).toEqual(["a.pdf", "b.pdf", "c.pdf"]);
    expect(rejected).toEqual({ type: ["photo.png"], total: ["big.pdf"], count: ["d.pdf"] });
  });

  it("takes exactly the limit, counts the same file once, and refuses empty files", () => {
    const full = sized("full.pdf", MAX_TOTAL_BYTES);
    expect(addFiles([], [full]).files).toHaveLength(1);
    expect(addFiles([full], [{ ...full }])).toEqual({ files: [full], rejected: { type: [], count: [], total: [] } });
    expect(addFiles([], [sized("empty.pdf", 0)]).rejected.type).toEqual(["empty.pdf"]);
  });
});

describe("filesError", () => {
  it("checks count, total and contents again on the server", () => {
    const ok = new TextEncoder().encode("%PDF-1.4");
    expect(filesError([ok, ok, ok])).toBeNull();
    expect(filesError([ok, ok, ok, ok])?.code).toBe("files-count");
    expect(filesError([new Uint8Array(MAX_TOTAL_BYTES + 1)])?.code).toBe("files-total");
    expect(filesError([new TextEncoder().encode("PK zip")])?.code).toBe("files-type");
  });
});

describe("withDocuments", () => {
  it("puts the PDFs before the text, and leaves a plain message alone", () => {
    expect(withDocuments("hi")).toBe("hi");
    expect(withDocuments("hi", ["QQ=="])).toEqual([
      { type: "document", source: { type: "base64", media_type: "application/pdf", data: "QQ==" } },
      { type: "text", text: "hi" },
    ]);
  });
});

describe("gaps with files", () => {
  it("sends the files to Claude with the goal, and the text stays optional", async () => {
    const out = await ask([pdf("my cv")]);
    expect(out.gaps[0].title).toBe("A gap from the CV");
    expect(Buffer.from(fake.requests[0].documents![0], "base64").toString()).toBe("%PDF-1.7\nmy cv");
    expect(fake.requests[0].user).toContain("Goal: Teach");
    expect(fake.requests[0].user).toContain("(see the attached documents)");
  });

  it("asks again for a new CV, not for the same files in another order", async () => {
    await ask([pdf("a"), pdf("b")]);
    await ask([pdf("b"), pdf("a")]);
    expect(fake.requests).toHaveLength(1);
    await ask([pdf("new")]);
    await ask([]);
    expect(fake.requests).toHaveLength(3);
  });

  it("keeps the answer and its translation off the disk, only when files are attached", async () => {
    await ask([pdf()]);
    expect(await translateTexts(["A gap from the CV"], "fr")).toEqual(["fr A gap from the CV"]);
    expect(onDisk()).toEqual([]);
    await ask([]);
    expect(onDisk()).toHaveLength(1);
  });

  it("says when a file isn't a PDF, whatever its name", async () => {
    const error = await ask([new File(["hello"], "cv.pdf", { type: "application/pdf" })]).catch((e) => e);
    expect(error).toBeInstanceOf(FilesError);
    expect(error.code).toBe("files-type");
    expect(fake.requests).toHaveLength(0);
  });

  it("blames the files only when Claude's error is about them", async () => {
    const badRequest = (message: string) => new Anthropic.BadRequestError(400, { error: { message } }, message, new Headers());
    fake.failWith = badRequest("The PDF specified was not valid.");
    expect(await ask([pdf()]).catch((e) => e.code)).toBe("files-unreadable");
    fake.failWith = badRequest("Your credit balance is too low");
    expect(await ask([pdf()]).catch((e) => e)).not.toBeInstanceOf(FilesError);
  });
});
