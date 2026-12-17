// Testes das funções puras da mesa de trabalho (dados falsos): node talent/testes/mesa.test.js
'use strict';
const assert = require('assert');
const path = require('path');
const M = require(path.join(__dirname, '..', 'app', 'mesa.js'));
const N = require(path.join(__dirname, '..', 'app', 'numeros.js'));

const dia = v => (/^\d{4}-\d{2}-\d{2}$/.test(v) ? v : new Date(v).toISOString().slice(0, 10));
const hoje = '2026-12-16';

// ---------- normalização da ficha ----------
assert.strictEqual(M.modalidade({ modalidade: 'Híbrido (3x)' }), 'Híbrido');
assert.strictEqual(M.modalidade({ modelo: 'home office' }), 'Remoto', 'sinônimo antigo');
assert.strictEqual(M.modalidade({}), '');
assert.strictEqual(M.nivel({ nivel: 'Analista Sr.' }), 'Sênior');
assert.strictEqual(M.nivel({ nivel: 'JR' }), 'Júnior');
assert.strictEqual(M.nivel({ nivel: 'Coordenador' }), 'Gestão');
assert.strictEqual(M.nivel({ nivel: 'qualquer coisa' }), 'Outro');
assert.strictEqual(M.aderencia({ aderencia: '87.4' }), 87);
assert.strictEqual(M.aderencia({ aderencia: 140 }), 100);
assert.strictEqual(M.aderencia({}), null);

// ---------- lista enriquecida, filtros e facetas ----------
const fichas = {
  a: { modalidade: 'Remoto', nivel: 'Pleno' }, b: { modalidade: 'Presencial', nivel: 'Sênior' },
  c: { nivel: 'Pleno' }, d: { modalidade: 'Híbrido' }, e: {}
};
const rows = [
  { chave: 'a', empresa: 'Acme', vaga: 'Analista de Redes', portal: 'Gupy', classe: 'enviada', rotulo: 'Envio confirmado', data_inscricao: '2026-12-16T13:00:00Z', atualizada_em: '2026-12-16T13:00:00Z' },
  { chave: 'b', empresa: 'Beta', vaga: 'SRE', portal: 'LinkedIn', classe: 'enviada', rotulo: 'Envio confirmado', data_inscricao: '2026-12-12T13:00:00Z', atualizada_em: '2026-12-12T13:00:00Z' },
  { chave: 'c', empresa: 'Cia', vaga: 'Suporte N2', portal: 'Gupy', classe: 'em_aberto', rotulo: 'Formulário pendente', data_inscricao: '', atualizada_em: '2026-11-01T10:00:00Z' },
  { chave: 'd', empresa: 'Delta', vaga: 'Analista Cloud', portal: '', classe: 'descartada', rotulo: 'Descartada', data_inscricao: '', atualizada_em: '2026-12-15T10:00:00Z' },
  { chave: 'e', empresa: 'Épsilon', vaga: 'Técnico', portal: 'Gupy', classe: 'enviada', rotulo: 'Envio confirmado', data_inscricao: '', atualizada_em: '' }
];
const base = M.enriquecer(rows, k => fichas[k], dia, hoje);
assert.strictEqual(base.length, 5);
assert.strictEqual(base[0].idade, 0, 'inscrição de hoje');
assert.strictEqual(base[2].idade, 45, 'sem inscrição usa a última atualização');
assert.strictEqual(base[4].idade, null, 'sem data nenhuma');
assert.ok(base[4].busca.includes('epsilon'), 'busca sem acento');

const f = M.novoFiltro();
assert.strictEqual(M.filtrar(base, f, N.FILTROS, hoje, dia).length, 5, 'sem filtro: todas');
f.situacao = 'enviadas';
assert.deepStrictEqual(M.filtrar(base, f, N.FILTROS, hoje, dia).map(r => r.chave), ['a', 'b', 'e']);
f.portais.add('Gupy');
assert.deepStrictEqual(M.filtrar(base, f, N.FILTROS, hoje, dia).map(r => r.chave), ['a', 'e']);
let fc = M.facetas(base, f, N.FILTROS, hoje, dia);
assert.strictEqual(fc.situacao.todas, 3, 'faceta de situação ignora a própria situação (3 vagas no Gupy)');
assert.strictEqual(fc.situacao.enviadas, 2);
assert.strictEqual(fc.portais.get('Gupy'), 2, 'faceta de portal ignora o próprio portal');
assert.strictEqual(fc.portais.get('LinkedIn'), 1);
assert.strictEqual(fc.portais.get('Não informado'), 0, 'portal vazio vira "Não informado"');
f.portais.clear(); f.situacao = 'todas'; f.periodo = '7d';
assert.deepStrictEqual(M.filtrar(base, f, N.FILTROS, hoje, dia).map(r => r.chave), ['a', 'b', 'd']);
fc = M.facetas(base, f, N.FILTROS, hoje, dia);
assert.strictEqual(fc.periodo[''], 5); assert.strictEqual(fc.periodo.hoje, 1); assert.strictEqual(fc.periodo.antes, 1);
f.periodo = ''; f.modalidades.add('Não informado');
assert.deepStrictEqual(M.filtrar(base, f, N.FILTROS, hoje, dia).map(r => r.chave), ['c', 'e']);
f.modalidades.clear(); f.q = 'ANALISTA';
assert.deepStrictEqual(M.filtrar(base, f, N.FILTROS, hoje, dia).map(r => r.chave), ['a', 'd']);
// A soma das situações bate com os números da fonte única.
const n = N.contar(rows, hoje, dia), todos = M.facetas(base, M.novoFiltro(), N.FILTROS, hoje, dia).situacao;
assert.deepStrictEqual([todos.todas, todos.enviadas, todos.hoje, todos.em_aberto, todos.descartadas], [n.total, n.enviada, n.hoje, n.em_aberto, n.descartada]);

// ---------- ordenação ----------
assert.deepStrictEqual(M.ordenar(base, 'empresa', 1).map(r => r.chave), ['a', 'b', 'c', 'd', 'e']);
assert.deepStrictEqual(M.ordenar(base, 'empresa', -1).map(r => r.chave), ['e', 'd', 'c', 'b', 'a']);
assert.deepStrictEqual(M.ordenar(base, 'data', -1).map(r => r.chave), ['a', 'd', 'b', 'c', 'e'], 'mais recente primeiro, sem data no fim');
assert.deepStrictEqual(M.ordenar(base, 'portal', 1).map(r => r.chave).slice(-1), ['d'], 'vazio sempre no fim');
assert.notStrictEqual(M.ordenar(base, 'vaga', 1), base, 'não altera a lista original');

// ---------- lista virtual ----------
assert.deepStrictEqual(M.janela(0, 400, 465), { ini: 0, fim: 18 });
assert.deepStrictEqual(M.janela(4000, 400, 465), { ini: 92, fim: 118 });
assert.deepStrictEqual(M.janela(18000, 800, 465), { ini: 442, fim: 465 }, 'nunca passa do total');
assert.deepStrictEqual(M.janela(0, 400, 0), { ini: 0, fim: 0 });

// ---------- faixa: 14 dias corridos, com os dias zerados ----------
const serie = M.serieDias(rows.filter(r => r.classe === 'enviada'), dia, hoje, 14);
assert.strictEqual(serie.length, 14);
assert.strictEqual(serie[13].d, hoje); assert.strictEqual(serie[13].n, 1);
assert.strictEqual(serie[0].d, '2026-12-03');
assert.strictEqual(serie.find(x => x.d === '2026-12-12').n, 1);
assert.strictEqual(serie.reduce((s, x) => s + x.n, 0), 2, 'inscrição sem data não entra');

// ---------- data curta ----------
const agora = new Date('2026-12-16T15:00:00Z');
assert.strictEqual(M.data('2026-12-16T13:04:00Z', agora), '16/12 10:04', 'horário de Brasília, sem o ano corrente');
assert.strictEqual(M.data('2025-03-02T13:04:00Z', agora), '02/03/25', 'outro ano mostra o ano');
assert.strictEqual(M.data('2026-11-30', agora), '30/11');
assert.strictEqual(M.data('', agora), '');

console.log('ok: mesa de trabalho (filtros, facetas, ordenação, lista virtual, faixa e datas)');
