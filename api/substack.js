// Lê o feed do Substack e devolve os 5 artigos mais recentes em JSON.
// O Vercel guarda a resposta por 1 hora, então o site se atualiza sozinho.
const FEED = 'https://rosaerazao.substack.com/feed';

const decode = s => s
  .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
  .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(+d))
  .replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'")
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&');

const tag = (xml, name) => {
  const m = xml.match(new RegExp('<' + name + '[^>]*>([\\s\\S]*?)</' + name + '>'));
  if (!m) return '';
  return m[1].replace(/^\s*<!\[CDATA\[/, '').replace(/\]\]>\s*$/, '');
};
const text = html => decode(html.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();

module.exports = async (req, res) => {
  try {
    const r = await fetch(FEED, { headers: { 'User-Agent': 'rosa-e-razao-site' } });
    if (!r.ok) throw new Error('feed ' + r.status);
    const xml = await r.text();
    const items = [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].slice(0, 5).map(([, it]) => {
      const link = text(tag(it, 'link'));
      const r160 = text(tag(it, 'description'));
      return {
        t: text(tag(it, 'title')),
        date: text(tag(it, 'pubDate')),
        link: /^https:\/\//.test(link) ? link : '',
        r: r160.length > 160 ? r160.slice(0, 157) + '…' : r160
      };
    }).filter(x => x.t);
    res.setHeader('Cache-Control', 's-maxage=3600, stale-while-revalidate=86400');
    res.status(200).json({ items });
  } catch (e) {
    res.setHeader('Cache-Control', 's-maxage=300');
    res.status(502).json({ items: [] });
  }
};
