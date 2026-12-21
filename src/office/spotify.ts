// Never open arbitrary links received through office chat.
export function spotifyLink(input: string, jam = false) {
  try {
    const url = new URL(input.trim());
    if (url.protocol !== "https:" || url.username || url.password || url.port) return;
    if (jam && ["spotify.link", "spotify.app.link"].includes(url.hostname) &&
        /^\/[\w-]+\/?$/.test(url.pathname)) return url.href;
    if (url.hostname !== "open.spotify.com") return;
    const allowed = jam ? /^\/(jam|socialsession)\/[\w-]+\/?$/ :
      /^\/(intl-[a-z-]+\/)?(playlist|album|track|artist|collection)\/[\w-]+\/?$/;
    if (allowed.test(url.pathname)) return url.href;
  } catch { return; }
}

export const JAM_PREFIX = "🎧 Convite para a Jam do Spotify · ";
