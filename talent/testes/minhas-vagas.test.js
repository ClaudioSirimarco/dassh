// Funções puras de Minhas vagas (dados falsos): node talent/testes/minhas-vagas.test.js
'use strict';
const assert = require('assert');
const path = require('path');
globalThis.window = {};
require(path.join(__dirname, '..', 'app', 'pilot.js'));
const { aplicar, volta, contar, paginas, dataBr, semRpc, portal } = window.TalentPilot.puras;
const hoje = '2026-12-22', v = (etapa, resposta = null, inscrita_em = null) => ({ chave: 'gupy:x:1', etapa, resposta, inscrita_em });

// O caminho normal: quero -> já me inscrevi -> resposta
let x = aplicar(v('quero'), 'inscrevi', hoje);
assert.deepStrictEqual([x.etapa, x.resposta, x.inscrita_em], ['inscrita', null, hoje]);
x = aplicar(x, 'entrevista', hoje);
assert.deepStrictEqual([x.etapa, x.resposta, x.inscrita_em], ['respondida', 'entrevista', hoje]);
// Sair depois de inscrita continua contando como inscrição; antes, vira desistência simples
assert.deepStrictEqual([aplicar(x, 'desisti', hoje).etapa, aplicar(x, 'desisti', hoje).resposta], ['respondida', 'desistencia']);
assert.strictEqual(aplicar(v('quero'), 'desisti', hoje).etapa, 'desisti');

// Desfazer: aplicar os passos sempre leva de volta, com as regras do banco (resposta exige inscrição antes)
const estados = [v('quero'), v('desisti'), v('inscrita', null, '2026-12-10'), ...['entrevista', 'teste', 'proposta', 'negativa', 'desistencia'].map(r => v('respondida', r, '2026-12-10'))];
const inscrita = s => s.etapa === 'inscrita' || s.etapa === 'respondida';
let pares = 0;
for (const antes of estados) for (const acao of ['quero', 'inscrevi', 'desisti', 'entrevista', 'sem_resposta']) {
  if (!inscrita(antes) && ['entrevista', 'sem_resposta'].includes(acao)) continue;
  let agora = aplicar(antes, acao, hoje);
  for (const [passo, quando] of volta(antes, agora)) {
    if (!['quero', 'inscrevi', 'desisti'].includes(passo)) assert(inscrita(agora), 'resposta sem inscrição: ' + JSON.stringify([antes, acao, passo]));
    agora = aplicar(agora, passo, quando || hoje);
  }
  assert.deepStrictEqual([agora.etapa, agora.resposta], [antes.etapa, antes.resposta], acao);
  if (inscrita(antes) && acao === 'quero') assert.strictEqual(agora.inscrita_em, '2026-12-10', 'a data original volta');
  pares++;
}
assert.deepStrictEqual(contar(estados), { quero: 1, inscrita: 1, respondida: 5, desisti: 1 });
assert.deepStrictEqual([paginas(0), paginas(8), paginas(9)], [1, 1, 2]);
assert.deepStrictEqual([dataBr('2026-12-22T03:00:00Z'), dataBr(null)], ['22/12/2026', '']);
assert(semRpc({ status: 404 }) && !semRpc({ status: 500 }) && !semRpc(null));
assert.deepStrictEqual([portal('gupy'), portal('Outro'), portal(null)], ['Gupy', 'Outro', '']);
console.log('ok: Minhas vagas (' + pares + ' marcações com desfazer, contagem, páginas e datas)');
