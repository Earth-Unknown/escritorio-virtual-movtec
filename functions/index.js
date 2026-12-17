// Busca de músicas no YouTube. A chave fica como segredo do Firebase (YOUTUBE_API_KEY), nunca no código.
const { onRequest } = require("firebase-functions/v2/https");
const { defineSecret } = require("firebase-functions/params");
const YOUTUBE_API_KEY = defineSecret("YOUTUBE_API_KEY");

const decode = (s = "") => s.replace(/&amp;/g, "&").replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">");

exports.ytSearch = onRequest({ secrets: [YOUTUBE_API_KEY], region: "southamerica-east1", cors: false }, async (req, res) => {
  const q = String(req.query.q ?? "").trim().slice(0, 80);
  if (q.length < 2) return res.status(200).json({ items: [] });
  try {
    const u = new URL("https://www.googleapis.com/youtube/v3/search");
    u.search = new URLSearchParams({
      part: "snippet", type: "video", videoEmbeddable: "true", videoCategoryId: "10",
      maxResults: "8", safeSearch: "moderate", q, key: YOUTUBE_API_KEY.value(),
    }).toString();
    const r = await fetch(u);
    const j = await r.json();
    if (!r.ok) return res.status(502).json({ error: j?.error?.message ?? "falha" });
    const items = (j.items ?? []).filter((i) => i.id?.videoId).map((i) => ({
      id: i.id.videoId, title: decode(i.snippet?.title), channel: decode(i.snippet?.channelTitle),
    }));
    res.set("Cache-Control", "public, max-age=300, s-maxage=3600");
    return res.status(200).json({ items });
  } catch {
    return res.status(502).json({ error: "falha" });
  }
});
