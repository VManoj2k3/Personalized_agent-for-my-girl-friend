import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { imageCollection } from "@/lib/crud";
import { igConfigured, recentMedia } from "@/lib/instagram";

// Grid preview: planned posts (local) on top of her live Instagram grid.
const c = imageCollection("planned_posts");

export async function GET() {
  let live: { id: string; media_url?: string; thumbnail_url?: string; permalink: string }[] = [];
  let error: string | undefined;
  if (igConfigured()) {
    try {
      live = await recentMedia(18);
    } catch (e) {
      error = (e as Error).message;
    }
  }
  return NextResponse.json({ planned: db.prepare("SELECT * FROM planned_posts ORDER BY position, id DESC").all(), live, connected: igConfigured(), error });
}
export const POST = c.POST;
export const DELETE = c.DELETE;
