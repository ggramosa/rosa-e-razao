// Moderação do mural, usada pela página /moderar.html.
// A senha fica só na variável MURAL_SENHA, na Vercel (mínimo de 12 caracteres).
const crypto = require('node:crypto');
const { redis, ler, ipDe, corpoDe, MURAL, FILA, configurado } = require('./_banco.js');

const SENHA = process.env.MURAL_SENHA || '';
const MAX_TENTATIVAS = 10;
const ESPERA = 15 * 60; // segundos

const hash = s => crypto.createHash('sha256').update(s).digest();
const senhaCerta = s => crypto.timingSafeEqual(hash(String(s || '')), hash(SENHA));

// Move da fila para o mural de uma vez só: se duas pessoas aprovarem juntas, não duplica.
const APROVAR = `if redis.call('LREM', KEYS[1], 1, ARGV[1]) == 1 then
  redis.call('LPUSH', KEYS[2], ARGV[1])
  redis.call('LTRIM', KEYS[2], 0, 499)
  return 1
end
return 0`;

const listar = async () => {
  const limpar = l => l.map(({ id, nome, msg, tipo, at }) => ({ id, nome, msg, tipo, at }));
  const [fila, mural] = await Promise.all([ler(FILA, 200), ler(MURAL, 500)]);
  return { fila: limpar(fila), mural: limpar(mural) };
};

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).end();
  if (!configurado) return res.status(503).json({ error: 'mural sem banco configurado' });
  if (SENHA.length < 12) return res.status(503).json({ error: 'defina MURAL_SENHA com pelo menos 12 caracteres' });
  try {
    const b = corpoDe(req);

    // conta a tentativa antes de conferir a senha; acertar zera a conta
    const chave = 'mod:' + ipDe(req);
    await redis(['SET', chave, 0, 'EX', ESPERA, 'NX']);
    if (await redis(['INCR', chave]) > MAX_TENTATIVAS) return res.status(429).json({ error: 'muitas tentativas' });
    if (!senhaCerta(b.senha)) return res.status(401).json({ error: 'senha incorreta' });
    await redis(['DEL', chave]);

    if (b.acao === 'listar') return res.status(200).json(await listar());
    if (!['aprovar', 'recusar', 'apagar'].includes(b.acao)) return res.status(400).json({ error: 'ação inválida' });

    const origem = b.acao === 'apagar' ? MURAL : FILA;
    const post = (await ler(origem, 500)).find(p => p.id === b.id);
    if (post) {
      if (b.acao === 'aprovar') await redis(['EVAL', APROVAR, 2, FILA, MURAL, post.bruto]);
      else await redis(['LREM', origem, 1, post.bruto]);
    }
    return res.status(200).json(await listar());
  } catch (e) {
    return res.status(500).json({ error: 'falha na moderação' });
  }
};
