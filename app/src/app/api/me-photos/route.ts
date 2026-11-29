import { imageCollection } from "@/lib/crud";
const c = imageCollection("my_photos");
export const { GET, POST, DELETE } = c;
