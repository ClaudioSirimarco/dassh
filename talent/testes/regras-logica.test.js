// node talent/testes/regras-logica.test.js — dados fictícios
const assert = require('assert'), R = require('../app/regras-logica.js');
const AREAS = ['Infraestrutura', 'Cloud', 'Segurança', 'DevOps', 'Redes', 'Suporte', 'Gestão de TI', 'Recursos Humanos', 'Dados'];
let n = 0; const t = (nome, f) => Promise.resolve().then(f).then(() => { n++; }, e => { console.error('FALHOU:', nome); throw e; });
// O que a nota enxerga (igual a talent_priv.avaliar)
const norma = x => R.chapado(x).replace(/[+#]/g, ' ').replace(/ +/g, ' ').trim();
const STOP = new Set('priorizar inclusive quando compativel fluxo separado avaliacao busca junior para com das dos que mais'.split(' '));
const pesos = x => [...new Set(norma(x).split(' ').filter(w => w.length >= 3 && !STOP.has(w)))].sort();
const bloqueios = x => String(x).split(/[,;\n]/).map(norma).filter(i => i.length >= 3 && i.split(' ').length <= 3).sort();
const lugares = x => String(x).split(/[,;\n]/).map(norma).filter(i => i.length >= 3).sort();
const dorme = ms => new Promise(r => setTimeout(r, ms));

(async () => {
  await t('local: reconhece região e remoto já ligados', () => {
    const x = 'Rio de Janeiro e região metropolitana; remoto elegível ao Brasil';
    assert.deepStrictEqual(R.lerLocal(x, { escopo: 'rj_metropolitano', remoto: true }), { cidades: [], outra: '' });
    assert.deepStrictEqual(R.lerLocal(x, { escopo: 'rj_metropolitano', remoto: false }), { cidades: [], outra: 'remoto elegível ao Brasil' });
    assert.strictEqual(R.lerLocal(x, { escopo: 'personalizado', remoto: true }).outra, 'Rio de Janeiro e região metropolitana');
  });
  await t('local: cidades viram etiquetas e a nota lê o mesmo', () => {
    const x = 'Recife, Olinda;Caruaru\nrecife; perto do metrô até 10 km', e = R.lerLocal(x, { escopo: 'personalizado' });
    assert.deepStrictEqual(e.cidades, ['Recife', 'Olinda', 'Caruaru']); assert.strictEqual(e.outra, 'perto do metrô até 10 km');
    assert.deepStrictEqual(new Set(lugares(R.escreverLocal(e))), new Set(lugares(x)));
    assert.strictEqual(R.cidadeLimpa('São Paulo, SP'), 'São Paulo SP');
  });
  await t('jornada: frase padrão vira chave e o resto fica', () => {
    const e = R.lerJornada('Verificar carga, escala, deslocamento e disponibilidade específica; não presumir aceitação. Tenho faculdade à noite.');
    assert.strictEqual(e.confirmar, true); assert.strictEqual(e.outra, 'Tenho faculdade à noite.');
  });
  await t('jornada: ida e volta', () => {
    const e = { carga: ['Período integral'], turno: ['Comercial', 'Noite'], escala: ['12x36'], viagem: ['Não viajo'], trajeto: ['Até 1h30'], confirmar: true, outra: 'Livre às quartas: só manhã' };
    assert.deepStrictEqual(R.lerJornada(R.escreverJornada(e)), e);
    assert.strictEqual(R.escreverJornada(R.lerJornada('')), '');
    assert.strictEqual(R.lerJornada('Turno: comercial, lunar').outra, 'Turno: comercial, lunar', 'linha meio reconhecida não perde nada');
    assert.strictEqual(R.lerJornada('Turno: noite\nTurno: tarde').outra, 'Turno: tarde');
  });
  await t('prioridades: reconhece, guarda o resto e não muda os pontos', () => {
    const x = 'Priorizar infraestrutura, cloud Azure/AWS, segurança, DevOps, redes, arquitetura, coordenação e supervisão. Suporte inclusive júnior quando compatível com o fluxo.';
    const e = R.lerPrioridades(x, AREAS);
    assert.deepStrictEqual(e.itens, ['Infraestrutura', 'Cloud', 'Azure', 'AWS', 'Segurança', 'DevOps', 'Redes', 'Arquitetura', 'Coordenação', 'Supervisão']);
    assert.strictEqual(e.outra, 'Suporte inclusive júnior quando compatível com o fluxo.');
    assert.deepStrictEqual(pesos(R.escreverPrioridades(e)), pesos(x));
    assert.deepStrictEqual(R.lerPrioridades(R.escreverPrioridades(e), AREAS), e);
  });
  await t('prioridades: palavras próprias e nomes com "de"', () => {
    const e = R.lerPrioridades('Priorizar Gestão de TI, Recursos Humanos, Node.js, kubernetes', AREAS);
    assert.deepStrictEqual(e, { itens: ['Gestão de TI', 'Recursos Humanos', 'Node.js', 'kubernetes'], outra: '' });
    assert.deepStrictEqual(R.lerPrioridades(R.escreverPrioridades(e), AREAS), e);
    assert.strictEqual(R.lerPrioridades('Não quero suporte', AREAS).itens.length, 0);
    for (const p of ['Avaliação de IA e Busca', 'Outras'].slice(0, 1)) assert.deepStrictEqual(pesos(p), []);
  });
  await t('restrições: regra fixa não vira palavra nem some', () => {
    const x = 'Não duplicar candidaturas, não enviar com requisitos obrigatórios não confirmados, não realizar testes seletivos ou entrevistas.';
    const e = R.lerExclusoes(x); assert.deepStrictEqual(e, { pular: [], palavras: [], fixas: x, outra: '' });
    e.pular.push('estagio'); const y = R.escreverExclusoes(e); assert(y.includes(x)); assert.deepStrictEqual(R.lerExclusoes(y), e);
  });
  await t('restrições: o que já tirava vaga continua tirando', () => {
    const x = 'telemarketing, Vendas externas; estágio, estagiário, estagiária\nNão aceito vaga sem salário informado', e = R.lerExclusoes(x);
    assert.deepStrictEqual([e.pular, e.palavras, e.outra], [['estagio'], ['telemarketing', 'Vendas externas'], 'Não aceito vaga sem salário informado']);
    assert.deepStrictEqual(bloqueios(R.escreverExclusoes(e)), bloqueios(x));
    const misto = 'telemarketing, qualquer coisa que exija carro próprio'; assert.deepStrictEqual(R.lerExclusoes(misto).outra, misto);
    assert.strictEqual(R.lerExclusoes('estágio').palavras[0], 'estágio', 'só parte da chave continua como palavra');
    for (const g of R.PULAR) for (const i of g.itens) assert(!R.palavraRuim(i), i);
    assert(R.palavraRuim('ab') && R.palavraRuim('uma frase bem grande'));
  });

  const bancada = (gravar, extra) => { const s = { a: 1, m: '' }, v = []; const g = R.gravador({ espera: 15, foto: () => ({ ...s }), aplicar: f => Object.assign(s, f), gravar, motivo: e => e.message, sinal: (l, e, tx, de) => v.push({ e, l, tx, de }), ...extra }); return { s, v, g }; };
  await t('toque: vários seguidos viram uma gravação', async () => {
    const g = []; const b = bancada(async f => { g.push(f.a); }); for (const x of [2, 3, 4]) { b.s.a = x; b.g.toque('a' + x); }
    assert(b.g.ativo()); await dorme(50); assert.deepStrictEqual(g, [4]); assert.strictEqual(b.v.at(-1).e, 'salvo'); assert.strictEqual(b.v.at(-1).l.length, 3); assert(!b.g.ativo());
  });
  await t('toque: erro diz o motivo, volta e tenta de novo', async () => {
    let cai = true; const b = bancada(async () => { if (cai) throw Error('sem rede'); }); b.s.a = 9; b.g.toque('x'); await dorme(40);
    assert.strictEqual(b.s.a, 1); const u = b.v.at(-1); assert.deepStrictEqual([u.e, u.tx], ['erro', 'sem rede']);
    cai = false; u.de(); assert.strictEqual(b.s.a, 9); await dorme(40); assert.strictEqual(b.v.at(-1).e, 'salvo'); assert.strictEqual(b.s.a, 9);
  });
  await t('toque: texto digitado não some no erro', async () => {
    let cai = true; const b = bancada(async () => { if (cai) throw Error('x'); }); b.s.m = 'minha regra'; b.g.toque('m', { texto: true }); await dorme(40);
    assert.strictEqual(b.s.m, 'minha regra'); assert(b.g.ativo()); cai = false; b.v.at(-1).de(); await dorme(40); assert(!b.g.ativo());
  });
  await t('toque durante a gravação não se perde, mesmo se a primeira falhar', async () => {
    const g = []; const b = bancada(async f => { const p = g.push(f.a); await dorme(30); if (p === 1) throw Error('caiu'); });
    b.s.a = 2; b.g.toque('p'); await dorme(25); b.s.a = 3; b.g.toque('q'); await dorme(120);
    assert.deepStrictEqual(g, [2, 3]); assert.strictEqual(b.s.a, 3); assert(!b.v.some(x => x.e === 'erro')); assert.strictEqual(b.v.at(-1).l.length, 2);
  });
  await t('toque incompleto não grava e desfaz ao sair', async () => {
    const g = []; const b = bancada(async f => { g.push(f.a); }, { falta: f => f.a === 5 ? 'Escolha uma cidade.' : '' }); b.s.a = 5; b.g.toque('x'); await dorme(30);
    assert.deepStrictEqual(g, []); assert.strictEqual(b.v.at(-1).e, 'falta'); assert(b.g.desistir()); assert.strictEqual(b.s.a, 1); assert(!b.g.desistir());
  });
  await t('agora(): grava já, sem esperar o tempo', async () => { const g = []; const b = bancada(async f => { g.push(f.a); }, { espera: 5000 }); b.s.a = 7; b.g.toque('x'); await b.g.agora(); assert.deepStrictEqual(g, [7]); });
  console.log('regras-logica: ' + n + ' testes ok');
})().catch(e => { console.error(e); process.exit(1); });
