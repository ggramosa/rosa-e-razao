// Acesso ao banco Upstash Redis, usado pelo mural e pela moderação.
// No Vercel: Storage > Marketplace > Upstash Redis > conectar a este projeto.
// Isso cria sozinho as variáveis KV_REST_API_URL e KV_REST_API_TOKEN.
// O nome começa com _ para a Vercel não publicar este arquivo como função.
const crypto = require('node:crypto');

const URL = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;

const MURAL = 'mural';      // mensagens aprovadas, que aparecem no site
const FILA = 'mural:fila';  // mensagens esperando aprovação

const redis = async cmd => {
  const r = await fetch(URL, {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + TOKEN, 'Content-Type': 'application/json' },
    body: JSON.stringify(cmd)
  });
  if (!r.ok) throw new Error('redis ' + r.status);
  return (await r.json()).result;
};

// O id sai do próprio conteúdo, então vale também para mensagens antigas.
const idDe = bruto => crypto.createHash('sha256').update(bruto).digest('hex').slice(0, 24);

const ler = async (chave, limite) => (await redis(['LRANGE', chave, 0, limite - 1]) || [])
  .map(bruto => { try { return { ...JSON.parse(bruto), id: idDe(bruto), bruto }; } catch { return null; } })
  .filter(Boolean)
  .sort((a, b) => b.at - a.at);

const ipDe = req => String(req.headers['x-forwarded-for'] || 'x').split(',')[0].trim();
const corpoDe = req => (typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body) || {};

module.exports = { redis, ler, ipDe, corpoDe, MURAL, FILA, configurado: Boolean(URL && TOKEN) };
