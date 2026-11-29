import { NextResponse } from "next/server";
import { db } from "./db";
import { saveUpload } from "./files";

/** Shared handlers for simple "upload an image into table X" collections. */
export function imageCollection(table: "my_photos" | "style_refs" | "memories" | "planned_posts" | "room_photos", extra: (form: FormData) => Record<string, string | number | null> = () => ({})) {
  return {
    async GET() {
      return NextResponse.json(db.prepare(`SELECT * FROM ${table} ORDER BY id DESC`).all());
    },
    async POST(req: Request) {
      const form = await req.formData();
      const files = form.getAll("image").filter((f): f is File => f instanceof File && f.size > 0);
      if (!files.length) return NextResponse.json({ error: "image required" }, { status: 400 });
      const cols = extra(form);
      for (const f of files) {
        const row = { file: await saveUpload(f), ...cols };
        const keys = Object.keys(row);
        db.prepare(`INSERT INTO ${table} (${keys.join(",")}) VALUES (${keys.map(() => "?").join(",")})`).run(...Object.values(row));
      }
      return NextResponse.json({ ok: true, count: files.length });
    },
    async DELETE(req: Request) {
      db.prepare(`DELETE FROM ${table} WHERE id=?`).run(Number(new URL(req.url).searchParams.get("id")));
      return NextResponse.json({ ok: true });
    },
  };
}
