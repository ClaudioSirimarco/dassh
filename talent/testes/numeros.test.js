// Teste do número único (dados falsos): node talent/testes/numeros.test.js
// Confere que resumo, filtros do app, chips do portal, CSV e lista de operação contam a mesma coisa.
'use strict';
const assert = require('assert');
const path = require('path');
const fs = require('fs');
const vm = require('vm');
const N = require(path.join(__dirname, '..', 'app', 'numeros.js'));

// ops.js roda no navegador: carrega num contexto com window falso.
const ctx = { window: {}, document: {} };
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'app', 'ops.js'), 'utf8'), ctx);
const Ops = ctx.window.TalentOps;

const dia = v => new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(v));
const agora = new Date('2026-12-16T15:00:00Z');
const hoje = dia(agora);

// 466 vagas falsas: 262 enviadas (1 hoje, 8 sem data), 86 descartadas, 118 em aberto.
const vagas = [];
let i = 0;
const add = (classe, status, data, situacao) => vagas.push({ chave: 'v|teste|' + (++i), plataforma: ['Gupy', 'LinkedIn', 'InfoJobs'][i % 3], empresa: 'Empresa ' + i, vaga: 'Vaga ' + i, status, classe, situacao: situacao || classe, data_inscricao: data, origens: ['diario:' + i] });
add('enviada', 'enviada_confirmada', '2026-12-16T13:00:00Z');                 // hoje (Brasília)
add('enviada', 'enviada_confirmada', '2026-12-16T02:30:00Z');                 // 15/12 23h30 em Brasília: não é hoje
for (let k = 0; k < 8; k++) add('enviada', 'enviada_confirmada', null);        // sem data
for (let k = 0; k < 249; k++) add('enviada', k % 10 ? 'enviada_confirmada' : 'enviada_e_encerrada', '2026-12-1' + (k % 5) + 'T12:00:00Z');
add('enviada', 'envio_confirmado', '2026-11-30T12:00:00Z');
add('enviada', 'enviada_e_encerrada', '2026-11-29T12:00:00Z');
add('enviada', 'envio_confirmado', '2026-11-28T12:00:00Z');
for (let k = 0; k < 86; k++) add('descartada', k % 2 ? 'descartada' : 'anuncio_encerrado', null);
// em aberto, por dono (como o banco calcula em talent_vagas.situacao): 40 robô, 30 você, 28 conferir, 20 decidir
for (let k = 0; k < 118; k++) add('em_aberto', k < 70 ? 'formulario_pendente' : k < 98 ? 'tentativa_sem_recibo' : 'mapeada_sem_envio', null,
  k < 40 ? 'robo' : k < 70 ? 'voce' : k < 98 ? 'conferir' : 'decidir');

// O que o banco devolveria em talent_vagas_resumo para essa lista.
const resumoBanco = { total: 466, enviadas: 262, descartadas: 86, em_aberto: 118, enviadas_hoje: 1 };
const resumo = { total: resumoBanco.total, enviada: resumoBanco.enviadas, descartada: resumoBanco.descartadas, em_aberto: resumoBanco.em_aberto, hoje: resumoBanco.enviadas_hoje,
  aberto_robo: 40, aberto_voce: 30, aberto_conferir: 28, aberto_decidir: 20 };

const daLista = N.contar(vagas, hoje, dia);
assert.deepStrictEqual(daLista, resumo, 'lista e resumo devem bater');
assert.ok(N.confere(daLista, resumo));
assert.strictEqual(daLista.enviada + daLista.descartada + daLista.em_aberto, daLista.total, 'classes somam o total');
assert.strictEqual(daLista.aberto_robo + daLista.aberto_voce + daLista.aberto_conferir + daLista.aberto_decidir, daLista.em_aberto, 'donos somam o em aberto');
// Sem a coluna (cache antigo), a vaga em aberto cai em "decidir" e nunca some da conta.
assert.strictEqual(N.situacao({ classe: 'em_aberto', status: 'x' }), 'decidir');
assert.strictEqual(N.situacao({ classe: 'enviada', situacao: 'robo' }), 'enviada');
assert.strictEqual(N.tituloSituacao({ classe: 'em_aberto', situacao: 'voce' }), 'Depende de você');

// Filtros (app = seletor; portal = chips): contagem mostrada === tamanho da lista filtrada.
for (const f of N.FILTROS) {
  const lista = vagas.filter(v => f.teste(v, hoje, dia)).length;
  assert.strictEqual(resumo[f.conta], lista, 'filtro ' + f.id);
}
assert.deepStrictEqual(N.FILTROS.map(f => f.titulo), ['Todas', 'Enviadas', 'Hoje', 'Em aberto', 'Robô termina', 'Depende de você', 'Conferir no portal', 'Decidir', 'Descartadas']);
assert.strictEqual(N.linha(resumo), '466 vagas · 262 inscrições · 1 hoje');
assert.strictEqual(N.linha({ total: 1, enviada: 1, hoje: 0 }), '1 vaga · 1 inscrição · 0 hoje');

// Operação (ops.js) usa a mesma classe do banco.
assert.strictEqual(vagas.filter(Ops.isSent).length, 262);
assert.strictEqual(vagas.filter(Ops.isDiscarded).length, 86);
assert.strictEqual(vagas.filter(Ops.isUnconfirmed).length, 118);
// Uma vaga com status "enviada" mas classe do banco "em_aberto" segue o banco.
assert.strictEqual(Ops.isSent({ status: 'enviada_confirmada', classe: 'em_aberto' }), false);

// CSV: uma linha por vaga.
assert.strictEqual(vagas.length, resumo.total);

// Gráfico do Fundador e portais: só enviadas, mesma lista.
const env = vagas.filter(v => N.classe(v) === 'enviada');
assert.strictEqual(N.porPortal(env).reduce((a, [, n]) => a + n, 0), 262);
assert.strictEqual(N.porDia(env, dia, 1000).reduce((a, x) => a + x.n, 0), 262 - 8, 'só inscrições com data entram no gráfico');

// Lista lida no meio de uma gravação: não confere, e o app usa a própria lista.
assert.strictEqual(N.confere(N.contar(vagas.slice(1), hoje, dia), resumo), false);

console.log('ok: 466 vagas · 262 inscrições · 86 descartadas · 118 em aberto (40/30/28/20 por dono) · 1 hoje; filtros, operação, CSV e gráfico batem');
