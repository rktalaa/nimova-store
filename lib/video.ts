// No server-only imports here: the product page gallery uses it in the browser.
/** Video links typed into the admin: an mp4/webm/mov file over https, or a YouTube or Vimeo page. */
export const okVideoUrl = (u: string) =>
  /^https:\/\/[^\s"'<>]+\.(mp4|webm|mov|m4v)(\?[^\s"'<>]*)?$/i.test(u) || !!videoEmbed(u);

/** The embed address for a YouTube or Vimeo page, or null for anything else. */
export function videoEmbed(u: string): string | null {
  const yt = u.match(/^https:\/\/(?:www\.|m\.)?(?:youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/);
  if (yt) return `https://www.youtube-nocookie.com/embed/${yt[1]}`;
  const vm = u.match(/^https:\/\/(?:www\.|player\.)?vimeo\.com\/(?:video\/)?(\d{6,12})/);
  if (vm) return `https://player.vimeo.com/video/${vm[1]}`;
  return null;
}

export const VIDEO_TYPES = ["video/mp4", "video/webm", "video/quicktime"];
export const VIDEO_MAX = 200 * 1024 * 1024;
