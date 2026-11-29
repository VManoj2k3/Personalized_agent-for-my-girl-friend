// Set this to the URL where the web app is hosted (see ../README.md, "Free hosting").
export const APP_URL = "https://varsha.duckdns.org";

// Gallery scan limits.
export const MAX_PHOTOS = 30;      // the post maker handles up to 30 at a time
export const MAX_SIDE = 1440;      // resize before handing to the app (enough for 1080px Instagram posts)
export const MIN_SIDE = 600;       // skip tiny images (stickers, thumbnails)
