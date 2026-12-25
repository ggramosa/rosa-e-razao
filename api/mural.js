// Mural da comunidade: mostra as mensagens aprovadas e recebe novas.
// Toda mensagem nova vai para a fila e só aparece depois de aprovada em /moderar.html.
const { redis, ler, ipDe, corpoDe, MURAL, FILA, configurado } = require('./_banco.js');

const TIPOS = ['Opinião', 'Ideia', 'Comentário', 'Pedido de ajuda'];
const MAX_FILA = 200;

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (!configurado) return res.status(503).json({ error: 'mural sem banco configurado' });
  try {
    if (req.method === 'GET') {
      const posts = (await ler(MURAL, 150)).map(({ nome, msg, tipo, at }) => ({ nome, msg, tipo, at }));
      return res.status(200).json({ posts });
    }
    if (req.method !== 'POST') return res.status(405).end();

    const b = corpoDe(req);
    const nome = String(b.nome || '').trim().slice(0, 40);
    const msg = String(b.msg || '').trim().slice(0, 800);
    const tipo = TIPOS.includes(b.tipo) ? b.tipo : 'Comentário';
    if (!nome || !msg) return res.status(400).json({ error: 'nome e mensagem são obrigatórios' });

    // uma mensagem a cada 20 segundos por pessoa (pelo IP)
    const ok = await redis(['SET', 'rl:' + ipDe(req), '1', 'EX', 20, 'NX']);
    if (!ok) return res.status(429).json({ error: 'espere um pouco' });

    // com a fila cheia, recusa a nova em vez de apagar as que já esperam
    if (await redis(['LLEN', FILA]) >= MAX_FILA) return res.status(503).json({ error: 'fila cheia' });

    await redis(['LPUSH', FILA, JSON.stringify({ nome, msg, tipo, at: Date.now() })]);
    return res.status(202).json({ pendente: true });
  } catch (e) {
    return res.status(500).json({ error: 'falha no mural' });
  }
};
