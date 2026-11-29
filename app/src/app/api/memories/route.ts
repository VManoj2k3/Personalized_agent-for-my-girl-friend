import { imageCollection } from "@/lib/crud";
import { today } from "@/lib/db";
const c = imageCollection("memories", (f) => ({ caption: String(f.get("caption") || "") || null, date: String(f.get("date") || "") || today() }));
export const { GET, POST, DELETE } = c;
