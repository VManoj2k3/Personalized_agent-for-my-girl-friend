// Reads photos directly from her phone's gallery (no picker). Uses the documented legacy
// expo-media-library API because it supports date-range filters and pagination.
import * as MediaLibrary from "expo-media-library/legacy";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import { File, Paths } from "expo-file-system";
import { MAX_PHOTOS, MAX_SIDE, MIN_SIDE } from "./config";

export async function ensurePermission(): Promise<boolean> {
  const current = await MediaLibrary.getPermissionsAsync(false, ["photo"]);
  if (current.granted) return true;
  const res = await MediaLibrary.requestPermissionsAsync(false, ["photo"]);
  return res.granted;
}

const looksLikeScreenshot = (a: MediaLibrary.Asset, screenshotAlbumId?: string) =>
  (screenshotAlbumId && a.albumId === screenshotAlbumId) || /screenshot|screen_shot|scrn/i.test(a.filename);

/** Newest-first photos from the last `days` days, skipping screenshots and tiny images. */
export async function findRecentPhotos(days: number): Promise<MediaLibrary.Asset[]> {
  const screenshots = await MediaLibrary.getAlbumAsync("Screenshots").catch(() => null);
  const createdAfter = Date.now() - days * 24 * 60 * 60 * 1000;
  const picked: MediaLibrary.Asset[] = [];
  let after: string | undefined;
  for (let page = 0; page < 20 && picked.length < MAX_PHOTOS; page++) {
    const res = await MediaLibrary.getAssetsAsync({
      first: 100,
      after,
      mediaType: MediaLibrary.MediaType.photo,
      sortBy: [[MediaLibrary.SortBy.creationTime, false]],
      createdAfter,
    });
    for (const a of res.assets) {
      if (picked.length >= MAX_PHOTOS) break;
      if (looksLikeScreenshot(a, screenshots?.id)) continue;
      if (Math.min(a.width, a.height) < MIN_SIDE) continue;
      picked.push(a);
    }
    if (!res.hasNextPage) break;
    after = res.endCursor;
  }
  return picked;
}

/** Resized JPEG as a data: URI, ready to hand to the web app. */
export async function toDataUri(asset: MediaLibrary.Asset): Promise<string> {
  let uri = asset.uri;
  if (!uri.startsWith("file://")) {
    const info = await MediaLibrary.getAssetInfoAsync(asset);
    uri = info.localUri ?? uri;
  }
  const landscape = asset.width >= asset.height;
  const ctx = ImageManipulator.manipulate(uri);
  if (Math.max(asset.width, asset.height) > MAX_SIDE) {
    ctx.resize(landscape ? { width: MAX_SIDE, height: null } : { width: null, height: MAX_SIDE });
  }
  const img = await ctx.renderAsync();
  const out = await img.saveAsync({ format: SaveFormat.JPEG, compress: 0.85, base64: true });
  return `data:image/jpeg;base64,${out.base64}`;
}

/** Save a finished post/story (data: URI from the web app) into her gallery. */
export async function saveToGallery(dataUri: string): Promise<void> {
  const perm = await MediaLibrary.requestPermissionsAsync(true, ["photo"]);
  if (!perm.granted) throw new Error("Permission to save photos was not given");
  const base64 = dataUri.slice(dataUri.indexOf(",") + 1);
  const file = new File(Paths.cache, `varsha-${Date.now()}.jpg`);
  await file.write(base64, { encoding: "base64" });
  await MediaLibrary.saveToLibraryAsync(file.uri);
  file.delete();
}
