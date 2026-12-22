// Regras da aba Fazer (dados falsos, parecidos com os reais): node talent/testes/fazer-logica.test.js
'use strict';
const assert = require('assert');
const path = require('path');
const F = require(path.join(__dirname, '..', 'app', 'fazer-logica.js'));
const q = (pergunta_id, texto, sk, extra = {}) => ({ pergunta_id, texto, tipo: 'texto', opcoes: [], escopo: 'vaga', estado: 'aberta', ...extra,
  contexto: { source_key: sk, empresa: 'Empresa ' + String(sk).slice(-1), vaga: 'Analista ' + String(sk).slice(-1), portal: 'gupy', ...(extra.contexto || {}) } });
const sn = { tipo: 'escolha', opcoes: ['Sim', 'Não'] };

// ---------- texto ----------
assert.strictEqual(F.limpar('7. Você tem CNH?'), 'Você tem CNH?');
assert.strictEqual(F.limpar('Acme SOC Pleno, 3: como você descreveria sua prática?', 'Acme', 'SOC'), 'Como você descreveria sua prática?');
assert.strictEqual(F.limpar('Acme (requisito): Você tem 5 anos?', 'Acme'), 'Você tem 5 anos?');
assert.strictEqual(F.limpar('Horário: 8h às 17h, tudo bem?', 'Acme'), 'Horário: 8h às 17h, tudo bem?', 'prefixo que não é a empresa fica');
assert.strictEqual(F.normalizar('1. Você é colaborador(a) do Grupo?'), F.normalizar('4) você é colaborador(a) do grupo'));
for (const t of ['Sim', 'Não', 'R$ 2.000,00 - R$ 2.500,00', 'De R$ 3 mil a R$ 4 mil', '']) assert.ok(F.soOpcao(t), 'só opção: ' + t);
for (const t of ['Tem CNH?', 'Salário: R$ 9.970 - Está de acordo?', 'Aceita PJ?']) assert.ok(!F.soOpcao(t), 'é pergunta: ' + t);
for (const t of ['7. Qual sua pretensão Salarial?', 'Qual valor da sua pretensão salarial?', 'Informe sua expectativa salarial']) assert.ok(F.ehPretensao({ texto: t }), t);
assert.ok(F.ehPretensao({ pergunta_id: 'acme_pretensao_faixa', texto: 'Qual faixa?' }));
assert.ok(!F.ehPretensao({ texto: 'Você aceita híbrido, considerando a pretensão na faixa de R$ 3.500?' }));
assert.ok(!F.ehPretensao({ texto: 'Qual foi a sua última remuneração?' }), 'último salário continua com a pessoa');
assert.ok(F.semTexto('Pergunta 6 de experiência técnica específica') && F.semTexto('19 perguntas abertas sobre NOC') && !F.semTexto('Perguntas em inglês te incomodam?'));

// ---------- ferramentas ----------
const fs = (t, x) => F.ferramentasDe({ pergunta_id: 'p', texto: t, tipo: 'texto', ...x }).map(f => f.chave);
assert.deepStrictEqual(fs('Você já trabalhou com Terraform e Ansible?'), ['terraform', 'ansible']);
assert.deepStrictEqual(fs('Já administrou o Azure DevOps?'), ['azure devops'], 'Azure DevOps não é Azure');
assert.deepStrictEqual(fs('Possui experiência com Docker?', sn), ['docker']);
for (const t of ['Você já trabalhou com Terraform? Em qual projeto?', 'Há quantos anos usa Docker?', 'Descreva sua experiência com SIEM', 'Você tem pelo menos 3 anos com AWS?',
  'Com quais ferramentas de SAST você já trabalhou?', 'Tem certificação em Kubernetes?', 'Você já usou AWS em produção?']) assert.deepStrictEqual(fs(t), [], 'só a pessoa responde: ' + t);
assert.deepStrictEqual(fs('Tem experiência com Docker?', { tipo: 'escolha', opcoes: ['Básico', 'Avançado'] }), [], 'nível próprio do formulário');
assert.deepStrictEqual(F.ferramentasDe({ pergunta_id: 'ferramenta_power_bi', texto: 'Power BI', tipo: 'escolha', opcoes: ['nunca', 'estudei', 'pratica', 'dominio'] }).map(f => [f.chave, f.rotulo]), [['power bi', 'Power BI']]);
assert.strictEqual(F.ferramenta('ferramenta_nova').rotulo, 'Ferramenta Nova', 'fora do catálogo também vira ficha');
assert.deepStrictEqual(F.itensParaGravar({ terraform: 'nunca', power_bi: 'estudei', cobol: 'dominio' }, { Terraform: 'pratica', 'power bi': 'dominio', 'Inteligência Artificial': 'estudei', x: 'inventado' }),
  { terraform: 'pratica', power_bi: 'dominio', 'inteligencia artificial': 'estudei' }, 'manda só o que mudou, sem acento, reaproveitando a chave que já existe');
for (const k of ['F5 BIG-IP', 'Azure DevOps', 'CI/CD', '.NET', 'C#', 'C++']) assert.match(Object.keys(F.itensParaGravar({}, { [k]: 'estudei' }))[0], /^[a-z0-9][a-z0-9 +#./_-]{0,59}$/, 'chave que o banco aceita: ' + k);
assert.deepStrictEqual(F.itensGravados([{ pergunta_id: 'experiencia_ferramentas', resposta: { itens: { a: 'nunca' } }, criado_em: '1' }, { pergunta_id: 'experiencia_ferramentas', resposta: { itens: { b: 'nunca' } }, criado_em: '2' }]), { b: 'nunca' });
assert.deepStrictEqual(F.lerNiveis([
  { pergunta_id: 'ferramenta_docker', resposta: { valor: 'pratica' }, criado_em: '2026-12-02' },
  { pergunta_id: 'experiencia_ferramentas', resposta: { itens: { docker: 'estudei', 'k8s': 'nunca', git: 'x' } }, criado_em: '2026-12-01' },
  { pergunta_id: 'experiencia_ferramentas', source_key: 'v1', resposta: { itens: { linux: 'dominio' } }, criado_em: '2026-12-03' }]), { docker: 'pratica', kubernetes: 'nunca' });
const r = (t, n, x) => F.respostaPelasFichas({ pergunta_id: 'p', texto: t, tipo: 'texto', ...x }, n);
assert.strictEqual(r('Já trabalhou com Docker?', {}), null);
assert.strictEqual(r('Possui experiência com Docker?', { docker: 'estudei' }, sn), 'Não', 'só estudou não é experiência');
assert.strictEqual(r('Possui experiência com Docker?', { docker: 'pratica' }, sn), 'Sim');
assert.strictEqual(r('Você conhece Docker?', { docker: 'estudei' }, sn), 'Sim');
assert.strictEqual(r('Possui experiência com Docker e Ansible?', { docker: 'pratica', ansible: 'nunca' }, sn), null, 'misturado: a pessoa decide');
assert.strictEqual(r('Já trabalhou com Docker e Ansible?', { docker: 'pratica', ansible: 'nunca' }), 'Docker: uso na prática. Ansible: nunca usei.');

// ---------- plano ----------
const fila = [
  { source_key: 'gupy:portal:1', estado: 'pergunta_pendente', aderencia: 90, perguntas: ['a', 'ferramenta_terraform', 'societaria'] },
  { source_key: 'gupy:portal:2', estado: 'pergunta_pendente', aderencia: 95, perguntas: ['b', 'c', 'd'] },
  { source_key: 'gupy:portal:3', estado: 'pergunta_pendente', aderencia: 80, perguntas: ['a3', 'societaria'] },
  { source_key: 'gupy:portal:4', estado: 'cancelada', aderencia: 99, perguntas: ['x'] },
  { source_key: 'gupy:portal:5', estado: 'pergunta_pendente', aderencia: 99, perguntas: ['y'] },
  { source_key: 'gupy:portal:6', estado: 'pergunta_pendente', aderencia: 70, perguntas: ['ferramenta_terraform'] }];
const perguntas = [
  q('a', '1. Você é colaborador(a) do Grupo Alfa?', 'gupy:portal:1', sn), q('a3', '4. Você é colaborador(a) do Grupo Alfa?', 'gupy:portal:3', sn),
  q('b', 'Fala espanhol?', 'gupy:portal:2'), q('c', 'Mora em Itu?', 'gupy:portal:2'), q('d', 'Pergunta 6 de experiência técnica', 'gupy:portal:2'),
  q('x', 'Vaga que sumiu?', 'gupy:portal:4'), q('y', 'Vaga já enviada?', 'gupy:portal:5'),
  q('societaria', 'Tem participação societária?', 'gupy:portal:1', { ...sn, escopo: 'global' }),
  q('soc_texto', 'Tem participação societária?', 'gupy:portal:3'),
  q('ferramenta_terraform', 'Terraform', 'gupy:portal:1', { escopo: 'global', tipo: 'escolha', opcoes: ['nunca', 'estudei', 'pratica', 'dominio'] }),
  q('s1', 'Tem parente na empresa?', 'gupy:portal:1'), q('s3', 'Tem parente na empresa?', 'gupy:portal:3'),
  q('sim', 'Sim', 'gupy:portal:2', sn), q('pretensao_salarial', 'Qual sua pretensão salarial?', 'gupy:portal:2'),
  q('solta', 'Aceita viajar?', undefined, { contexto: { source_key: undefined, empresa: '', vaga: '' } }),
  q('sotexto', 'Etapa de questionário com experiência específica', 'gupy:portal:7')];
const vagas = [{ chave: 'v|gupy|5', classe: 'enviada', origens: ['Gupy:candidatura:77'] }];
const radar = [{ source_key: 'gupy:portal:1', link: 'https://x.test/1' }, { source_key: 'gupy:portal:6', empresa: 'Empresa 6 🚀', vaga: 'SRE', portal: 'gupy', link: 'javascript:1' }];
const p = F.montarPlano({ perguntas, fila, vagas, radar, niveis: {} });
assert.deepStrictEqual(p.vagas.map(v => [v.sk.slice(-1), v.faltam]), [['2', 2], ['6', 1], ['3', 3], ['1', 4]], 'ordem por valor: aderência menos 10 por pergunta extra; empate, a que pede menos');
assert.deepStrictEqual(p.ocultas, { encerradas: 2, opcao: 1, pretensao: 1 });
const colab = p.grupos.find(g => /colaborador/.test(g.titulo));
assert.deepStrictEqual([colab.sks.length, colab.itens.length, colab.titulo], [2, 2, 'Você é colaborador(a) do Grupo Alfa?'], 'mesma pergunta, uma vez, duas vagas');
assert.strictEqual(p.grupos.filter(g => /parente/.test(g.titulo)).length, 2, '"na empresa" muda de sentido por empresa: não junta');
const soc = p.grupos.filter(g => /societária/.test(g.titulo));
assert.ok(soc.length === 1 && soc[0].geral && soc[0].itens.length === 2 && soc[0].ops.length === 2, 'a global puxa a igual que é da vaga');
assert.deepStrictEqual(p.gerais.map(g => g.titulo).sort(), ['Tem participação societária?', 'Você é colaborador(a) do Grupo Alfa?']);
assert.deepStrictEqual([p.ferramentas.faltam, p.ferramentas.vagas, p.ferramentas.fichas[0].rotulo], [1, 2, 'Terraform'], 'ferramenta_<nome> vira ficha e sabe quais vagas espera');
assert.ok(!p.grupos.some(g => /terraform/i.test(g.titulo)), 'ferramenta não aparece solta');
assert.deepStrictEqual(p.semVaga.map(v => [v.sk, v.faltam]), [['', 1]], 'sem vaga nunca se mistura');
assert.deepStrictEqual(p.paradas.map(v => v.empresa), ['Empresa 7'], 'sem o texto da pergunta: não conta como espera da pessoa');
const v1 = p.vagas.find(v => v.sk.endsWith('1')), v6 = p.vagas.find(v => v.sk.endsWith('6'));
assert.deepStrictEqual([v1.link, v1.portal, v1.podeDesistir, v6.empresa, v6.link], ['https://x.test/1', 'Gupy', true, 'Empresa 6', ''], 'link só https; emoji sai do nome');
assert.strictEqual(p.vagas.find(v => v.sk.endsWith('2')).podeDesistir, false);

// Sim/Não com níveis misturados volta a ser pergunta comum da vaga
const mix = F.montarPlano({ perguntas: [q('m', 'Possui experiência com Docker e Ansible?', 'gupy:portal:1', sn)], fila: [], vagas: [], radar: [], niveis: { docker: 'pratica', ansible: 'nunca' } });
assert.deepStrictEqual([mix.ferramentas.itens.length, mix.vagas[0].grupos.length], [0, 1]);

// 0 e 140
const zero = F.montarPlano({}); assert.deepStrictEqual([zero.vagas.length, zero.gerais.length, zero.semVaga.length], [0, 0, 0]);
const muitas = Array.from({ length: 140 }, (_, i) => q('p' + i, i % 3 ? 'Pergunta única número ' + i + ' da vaga?' : 'Aceita trabalhar em turno?', 'gupy:portal:' + (100 + (i >> 1))));
const t0 = Date.now(), cem = F.montarPlano({ perguntas: muitas, fila: [], vagas: [], radar: [] });
assert.strictEqual(cem.vagas.length, 70); assert.strictEqual(cem.gerais[0].sks.length, 47); assert.ok(Date.now() - t0 < 500, 'rápido com 140');
console.log('ok: aba Fazer (limpeza, agrupamento, ordem, ferramentas, níveis, 0 e 140 perguntas)');
