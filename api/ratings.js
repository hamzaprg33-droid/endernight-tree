// Speichert Bewertungen in Upstash Redis (kostenlos über Vercel)
const URL_ = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;

async function redis(...cmd) {
  const r = await fetch(URL_, {
    method: "POST",
    headers: { Authorization: `Bearer ${TOKEN}` },
    body: JSON.stringify(cmd),
  });
  const data = await r.json();
  if (data.error) throw new Error(data.error);
  return data.result;
}

module.exports = async (req, res) => {
  try {
    if (req.method === "POST") {
      const { name, stars, text = "", code } = req.body || {};
      if (!process.env.RATING_CODE || code !== process.env.RATING_CODE)
        return res.status(403).json({ error: "code" });
      const n = String(name || "").trim().slice(0, 30);
      const s = Number(stars);
      if (!n || !Number.isInteger(s) || s < 1 || s > 5)
        return res.status(400).json({ error: "input" });
      // Ein Eintrag pro Name: erneutes Bewerten überschreibt den alten
      await redis("HSET", "ratings", n.toLowerCase(), JSON.stringify({
        name: n, stars: s, text: String(text).trim().slice(0, 300), date: Date.now(),
      }));
    } else if (req.method !== "GET") {
      return res.status(405).end();
    }
    const list = ((await redis("HVALS", "ratings")) || [])
      .map((v) => JSON.parse(v))
      .sort((a, b) => b.date - a.date);
    res.status(200).json(list);
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: "server" });
  }
};
