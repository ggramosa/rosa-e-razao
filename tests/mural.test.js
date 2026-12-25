const { test, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const bancoFalso = require('./banco-falso.js');

process.env.KV_REST_API_URL = 'http://banco.test';
process.env.KV_REST_API_TOKEN = 'token-de-teste';
process.env.MURAL_SENHA = 'senha-só-de-teste';
const SENHA = process.env.MURAL_SENHA;

let banco;
global.fetch = async (_, { body }) => ({ ok: true, json: async () => ({ result: banco.rodar(JSON.parse(body)) }) });
beforeEach(() => { banco = bancoFalso(); });

const mural = require('../api/mural.js');
const moderacao = require('../api/moderacao.js');

const chamar = async (fn, method, body, ip = '1.1.1.1') => {
  const r = { status: 200 };
  const res = { setHeader() {}, status(s) { r.status = s; return this; }, json(j) { r.json = j; return this; }, end() { return this; } };
  await fn({ method, body, headers: { 'x-forwarded-for': ip } }, res);
  return r;
};
const enviar = (msg, ip) => chamar(mural, 'POST', { nome: 'Ana', msg, tipo: 'Ideia' }, ip);
const moderar = (acao, id, senha = SENHA) => chamar(moderacao, 'POST', { senha, acao, id });
const publicas = async () => (await chamar(mural, 'GET')).json.posts;

test('mensagem nova espera na fila e não aparece no mural', async () => {
  assert.equal((await enviar('oi')).status, 202);
  assert.deepEqual(await publicas(), []);
  assert.equal((await moderar('listar')).json.fila[0].msg, 'oi');
});

test('aprovar publica a mensagem, e aprovar de novo não duplica', async () => {
  await enviar('oi');
  const { id } = (await moderar('listar')).json.fila[0];
  const r = await moderar('aprovar', id);
  assert.equal(r.json.fila.length, 0);
  await moderar('aprovar', id);
  const p = await publicas();
  assert.equal(p.length, 1);
  assert.deepEqual(Object.keys(p[0]).sort(), ['at', 'msg', 'nome', 'tipo']);
});

test('recusar apaga da fila sem publicar', async () => {
  await enviar('spam');
  const { id } = (await moderar('listar')).json.fila[0];
  assert.equal((await moderar('recusar', id)).json.fila.length, 0);
  assert.deepEqual(await publicas(), []);
});

test('apagar tira só a mensagem escolhida, inclusive as anteriores à moderação', async () => {
  banco.rodar(['LPUSH', 'mural', JSON.stringify({ nome: 'A', msg: 'fica', tipo: 'Ideia', at: 1 })]);
  banco.rodar(['LPUSH', 'mural', JSON.stringify({ nome: 'B', msg: 'sai', tipo: 'Ideia', at: 2 })]);
  const { id } = (await moderar('listar')).json.mural.find(p => p.msg === 'sai');
  await moderar('apagar', id);
  assert.deepEqual((await publicas()).map(p => p.msg), ['fica']);
});

test('senha errada ou ausente não lista nem altera nada', async () => {
  await enviar('oi');
  const { id } = (await moderar('listar')).json.fila[0];
  for (const s of ['errada', '', null]) {
    const r = await moderar('aprovar', id, s);
    assert.equal(r.status, 401);
    assert.equal(r.json.fila, undefined);
  }
  assert.deepEqual(await publicas(), []);
});

test('depois de 10 erros, até a senha certa é recusada', async () => {
  for (let i = 0; i < 10; i++) assert.equal((await moderar('listar', null, 'errada')).status, 401);
  assert.equal((await moderar('listar')).status, 429);
});

test('usar a senha certa várias vezes não bloqueia', async () => {
  for (let i = 0; i < 15; i++) assert.equal((await moderar('listar')).status, 200);
});

test('sem senha configurada, ou com senha curta, a moderação fica fechada', async () => {
  const caminho = require.resolve('../api/moderacao.js');
  try {
    for (const s of ['', 'curta']) {
      process.env.MURAL_SENHA = s;
      delete require.cache[caminho];
      assert.equal((await chamar(require(caminho), 'POST', { senha: s, acao: 'listar' })).status, 503);
    }
  } finally { process.env.MURAL_SENHA = SENHA; delete require.cache[caminho]; }
});

test('mantém os limites de envio', async () => {
  assert.equal((await enviar('')).status, 400);
  assert.equal((await enviar('um')).status, 202);
  assert.equal((await enviar('dois')).status, 429);
  for (let i = 0; i < 199; i++) banco.rodar(['LPUSH', 'mural:fila', JSON.stringify({ nome: 'x', msg: 'x' + i, at: i })]);
  assert.equal((await enviar('cheia', '2.2.2.2')).status, 503);
});
