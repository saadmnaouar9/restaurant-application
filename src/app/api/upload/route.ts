import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { getSession } from "@/lib/auth";
import { can } from "@/lib/perms";

export const runtime = "nodejs";
const TYPES: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

export async function POST(req: Request) {
  const s = await getSession();
  if (!s || !(can(s.role, "products") || can(s.role, "settings"))) return Response.json({ error: "Forbidden" }, { status: 403 });
  const fd = await req.formData();
  const f = fd.get("file");
  if (!(f instanceof File)) return Response.json({ error: "No file" }, { status: 400 });
  const ext = TYPES[f.type];
  if (!ext) return Response.json({ error: "Only JPG, PNG or WebP images" }, { status: 400 });
  if (f.size > 4 * 1024 * 1024) return Response.json({ error: "Max 4 MB" }, { status: 400 });
  const buf = Buffer.from(await f.arrayBuffer());
  // verify magic bytes so a renamed file can't be uploaded
  const ok = (ext === "jpg" && buf[0] === 0xff && buf[1] === 0xd8) || (ext === "png" && buf.subarray(1, 4).toString() === "PNG") || (ext === "webp" && buf.subarray(8, 12).toString() === "WEBP");
  if (!ok) return Response.json({ error: "Invalid image" }, { status: 400 });
  const dir = path.join(process.cwd(), "public", "uploads");
  await mkdir(dir, { recursive: true });
  const name = `${randomUUID()}.${ext}`;
  await writeFile(path.join(dir, name), buf);
  return Response.json({ url: `/uploads/${name}` });
}
