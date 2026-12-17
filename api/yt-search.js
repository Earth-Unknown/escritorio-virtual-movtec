// Busca de músicas no YouTube (função serverless da Vercel). A chave fica só no servidor (YOUTUBE_API_KEY).
const decode = (s = "") => s.replace(/&amp;/g, "&").replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">");

export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  if (req.method === "OPTIONS") return res.status(204).end();
  const q = String(req.query?.q ?? "").trim().slice(0, 80);
  const key = process.env.YOUTUBE_API_KEY;
  if (!key) return res.status(501).json({ error: "sem-chave" });
  if (q.length < 2) return res.status(200).json({ items: [] });
  try {
    const u = new URL("https://www.googleapis.com/youtube/v3/search");
    u.search = new URLSearchParams({
      part: "snippet", type: "video", videoEmbeddable: "true", videoCategoryId: "10",
      maxResults: "8", safeSearch: "moderate", q, key,
    }).toString();
    const r = await fetch(u);
    const j = await r.json();
    if (!r.ok) return res.status(502).json({ error: j?.error?.message ?? "falha" });
    const items = (j.items ?? []).filter((i) => i.id?.videoId).map((i) => ({
      id: i.id.videoId,
      title: decode(i.snippet?.title),
      channel: decode(i.snippet?.channelTitle),
    }));
    res.setHeader("Cache-Control", "public, s-maxage=3600, stale-while-revalidate=86400");
    return res.status(200).json({ items });
  } catch {
    return res.status(502).json({ error: "falha" });
  }
}
