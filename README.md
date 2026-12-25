<h1 align="center">Rosa &amp; Razão</h1>

<p align="center">
  Site de uma comunidade de garotas que falam de ciência, mulheres na STEM e ficção.
</p>

<p align="center">
  <a href="https://rosa-e-razao.vercel.app"><img alt="Site no ar" src="https://img.shields.io/badge/site-no%20ar-e34a74?style=for-the-badge&logo=vercel&logoColor=white"></a>
  <img alt="HTML5" src="https://img.shields.io/badge/HTML5-e34f26?style=for-the-badge&logo=html5&logoColor=white">
  <img alt="JavaScript" src="https://img.shields.io/badge/JavaScript-f7df1e?style=for-the-badge&logo=javascript&logoColor=black">
  <img alt="Upstash Redis" src="https://img.shields.io/badge/Upstash%20Redis-dc382d?style=for-the-badge&logo=redis&logoColor=white">
</p>

<p align="center">
  <a href="https://rosa-e-razao.vercel.app"><strong>Acessar o site</strong></a> ·
  <a href="https://rosa-e-razao.vercel.app/#comunidade">Mural da comunidade</a> ·
  <a href="https://rosaerazao.substack.com/">Substack</a>
</p>

---

## Sobre o projeto

O Rosa & Razão publica artigos, posts, podcasts e edits sobre ciência. Este site reúne tudo em um lugar só: apresenta o projeto e os setores, mostra os trabalhos e abre um mural para a comunidade.

> **Em construção:** parte dos textos, trabalhos e links ainda é exemplo e será trocada pelo conteúdo real.

## Funcionalidades

- **Parede de molduras** na página inicial, desenhada em SVG no código, com as capas dos posts do Instagram.
- **Artigos do Substack**, lidos do feed e atualizados sozinhos. Enquanto o feed está vazio, aparecem exemplos.
- **Setores**, cada um com uma página que mostra o que faz, a liderança e os trabalhos.
- **Portfólio** com filtros por tipo e por tema.
- **Mural da comunidade**, com quatro tipos de mensagem e filtro. Cada mensagem só aparece depois de aprovada.
- **Página de bio** com os links das redes.

## Como funciona

O site é uma página única em HTML, CSS e JavaScript, sem framework e sem etapa de build. As seções trocam pelo endereço (`#sobre`, `#setores`, `#comunidade`). Três funções na Vercel cuidam do que precisa de servidor:

| Arquivo | O que faz |
|---|---|
| `index.html` | O site inteiro: textos, estilos e comportamento |
| `molduras.json` | Os posts que aparecem nas molduras |
| `api/substack.js` | Lê o feed e devolve os 5 artigos mais recentes, com cache de 1 hora |
| `api/mural.js` | Mostra as mensagens aprovadas e põe as novas na fila |
| `api/moderacao.js` | Lista, aprova, recusa e apaga mensagens, com senha |
| `moderar.html` | A página de moderação |

O mural mostra as 150 mensagens mais recentes e guarda até 500. Cada mensagem tem no máximo 800 caracteres, e a mesma conexão (IP) precisa esperar 20 segundos entre uma e outra. O texto é tratado antes de ir para a página, então código enviado como mensagem não é executado.

## Moderar o mural

Abra `/moderar.html` no site e entre com a senha da moderação. Lá dá para aprovar ou recusar o que está na fila e apagar o que já foi publicado.

A senha fica na variável `MURAL_SENHA`, na Vercel, e precisa ter pelo menos 12 caracteres. Depois de 10 erros seguidos, a mesma conexão espera 15 minutos. A fila guarda até 200 mensagens; quando enche, o mural para de receber novas até alguém moderar.

## Trocar os posts das molduras

Edite o `molduras.json`, do post mais recente para o mais antigo, com até 7 itens. O primeiro vai para a moldura grande do centro.

```json
{
  "items": [
    { "t": "Título do post", "l": "https://www.instagram.com/p/..." }
  ]
}
```

`t` é o título e `l` é o link, que é opcional. Com a lista vazia, o site mostra os exemplos.

## Rodar no computador

Para ver só a página, sem o mural e sem os artigos do Substack:

```bash
git clone https://github.com/ggramosa/rosa-e-razao.git
cd rosa-e-razao
python3 -m http.server 8000
```

Depois abra `http://localhost:8000`.

Para rodar também as funções, com Node 18 ou mais novo e uma conta na Vercel:

```bash
npx vercel dev
```

Para rodar os testes do mural, que usam um banco falso e não precisam de conta:

```bash
npm test
```

## Publicar

1. Importe o repositório na Vercel. Não é preciso configurar build.
2. Em **Storage**, crie um banco **Upstash Redis** e conecte ao projeto.
3. Em **Settings > Environment Variables**, crie `MURAL_SENHA` com a senha da moderação e publique de novo.

A conexão cria sozinha as variáveis `KV_REST_API_URL` e `KV_REST_API_TOKEN`. Sem elas, o site funciona e o mural avisa que abre em breve.

## Próximos passos

- [ ] Trocar os textos, trabalhos e links de exemplo pelo conteúdo real
- [ ] Preencher a liderança de cada setor

---

Feito por [Maria Rita](https://github.com/ggramosa).
