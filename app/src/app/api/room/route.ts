import { imageCollection } from "@/lib/crud";
const c = imageCollection("room_photos");
export const { GET, POST, DELETE } = c;
