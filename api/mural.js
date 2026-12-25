// Mural da comunidade. Guarda as mensagens num banco Upstash Redis.
// No Vercel: Storage > Marketplace > Upstash Redis > conectar a este projeto.
// Isso cria sozinho as variáveis KV_REST_API_URL e KV_REST_API_TOKEN.
const URL = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
const TIPOS = ['Opinião', 'Ideia', 'Comentário', 'Pedido de ajuda'];
const KEY = 'mural';

const redis = async cmd => {
  const r = await fetch(URL, {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + TOKEN, 'Content-Type': 'application/json' },
    body: JSON.stringify(cmd)
  });
  if (!r.ok) throw new Error('redis ' + r.status);
  return (await r.json()).result;
};

const list = async () => (await redis(['LRANGE', KEY, 0, 149]) || [])
  .map(s => { try { return JSON.parse(s); } catch { return null; } })
  .filter(Boolean);

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (!URL || !TOKEN) return res.status(503).json({ error: 'mural sem banco configurado' });
  try {
    if (req.method === 'GET') return res.status(200).json({ posts: await list() });
    if (req.method !== 'POST') return res.status(405).end();

    const b = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
    const nome = String(b.nome || '').trim().slice(0, 40);
    const msg = String(b.msg || '').trim().slice(0, 800);
    const tipo = TIPOS.includes(b.tipo) ? b.tipo : 'Comentário';
    if (!nome || !msg) return res.status(400).json({ error: 'nome e mensagem são obrigatórios' });

    // uma mensagem a cada 20 segundos por pessoa (pelo IP)
    const ip = String(req.headers['x-forwarded-for'] || 'x').split(',')[0].trim();
    const ok = await redis(['SET', 'rl:' + ip, '1', 'EX', 20, 'NX']);
    if (!ok) return res.status(429).json({ error: 'espere um pouco' });

    await redis(['LPUSH', KEY, JSON.stringify({ nome, msg, tipo, at: Date.now() })]);
    await redis(['LTRIM', KEY, 0, 499]);
    return res.status(200).json({ posts: await list() });
  } catch (e) {
    return res.status(500).json({ error: 'falha no mural' });
  }
};
