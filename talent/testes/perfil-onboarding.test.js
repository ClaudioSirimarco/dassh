// Perfil profissional e configuração inicial (dados fictícios): node talent/testes/perfil-onboarding.test.js
// Confere o leitor de currículo/LinkedIn, a leitura de PDF, a ramificação do onboarding e o formato gravado na busca.
'use strict';
const assert = require('assert');
const path = require('path');
const fs = require('fs');
const D = require(path.join(__dirname, '..', 'app', 'perfil-dados.js'));
const PDF = require(path.join(__dirname, '..', 'app', 'perfil-pdf.js'));
let ok = 0; const t = (nome, fn) => { try { fn(); ok++; } catch (e) { console.error('FALHOU:', nome); throw e; } };

// ---------- 1. Texto do PDF do LinkedIn (coluna lateral primeiro, depois a principal) ----------
const linkedin = `Contato
fulano.exemplo@exemplo.com
www.linkedin.com/in/fulano-
exemplo-123 (LinkedIn)
Principais competências
Microsoft Azure
Active Directory
VMware vSphere
Languages
Inglês (Professional Working)
Português (Native or Bilingual)
Espanhol (Elementary)
Certifications
Microsoft Certified: Azure Administrator Associate
AWS Certified Solutions Architect – Associate
ITIL 4 Foundation
Fulano de Tal Exemplo
Analista de Infraestrutura Sênior | Cloud Azure | VMware
Rio de Janeiro, Rio de Janeiro, Brasil
Resumo
Profissional de infraestrutura com 12 anos de experiência em ambientes Windows e Linux,
virtualização e nuvem.
Experiência
Empresa Exemplo Saúde
Analista de Infraestrutura Sênior
março de 2021 - Present (3 anos 9 meses)
Rio de Janeiro, Brasil
Administração de servidores Windows Server e Linux.
Migração de 120 VMs para o Azure.
Banco Fictício S.A.
6 anos 2 meses
Analista de Suporte Pleno
janeiro de 2017 - fevereiro de 2021 (4 anos 2 meses)
Atendimento N2 e gestão do Active Directory.
Técnico de Suporte
novembro de 2014 - dezembro de 2016 (2 anos 2 meses)
Suporte a usuários.
Formação acadêmica
Universidade Exemplo
Bacharelado, Sistemas de Informação · (2010 - 2014)
Escola Técnica Fictícia
Técnico em Redes · (2008 - 2009)
Page 1 of 2`;

t('LinkedIn: cabeçalho, links e local', () => {
  const r = D.analisarCurriculo(linkedin, 'linkedin');
  assert.strictEqual(r.nome_exibicao, 'Fulano de Tal Exemplo');
  assert.strictEqual(r.titulo, 'Analista de Infraestrutura Sênior | Cloud Azure | VMware');
  assert.strictEqual(r.cidade, 'Rio de Janeiro'); assert.strictEqual(r.uf, 'RJ');
  assert.strictEqual(r.linkedin_url, 'https://www.linkedin.com/in/fulano-exemplo-123');
  assert.ok(r.resumo.startsWith('Profissional de infraestrutura com 12 anos'));
  assert.ok(!r.certificacoes.some(c => /Fulano/.test(c.nome)), 'o nome não pode virar certificação');
  assert.strictEqual(r.origem.nome_exibicao, 'linkedin');
});
t('LinkedIn: experiências com empresa agrupada', () => {
  const r = D.analisarCurriculo(linkedin, 'linkedin');
  assert.strictEqual(r.experiencias.length, 3, JSON.stringify(r.experiencias, null, 1));
  const [a, b, c] = r.experiencias;
  assert.deepStrictEqual([a.empresa, a.cargo, a.inicio, a.atual], ['Empresa Exemplo Saúde', 'Analista de Infraestrutura Sênior', '2021-03', true]);
  assert.strictEqual(a.local, 'Rio de Janeiro, Brasil');
  assert.ok(a.descricao.includes('Migração de 120 VMs'));
  assert.deepStrictEqual([b.empresa, b.cargo, b.inicio, b.fim], ['Banco Fictício S.A.', 'Analista de Suporte Pleno', '2017-01', '2021-02']);
  assert.deepStrictEqual([c.empresa, c.cargo, c.inicio, c.fim], ['Banco Fictício S.A.', 'Técnico de Suporte', '2014-11', '2016-12']);
  assert.ok(!b.descricao.includes('Técnico de Suporte'));
  assert.strictEqual(r.cargo_atual, 'Analista de Infraestrutura Sênior'); assert.strictEqual(r.empresa_atual, 'Empresa Exemplo Saúde');
});
t('LinkedIn: formação, certificações, idiomas e competências', () => {
  const r = D.analisarCurriculo(linkedin, 'linkedin');
  assert.deepStrictEqual(r.formacao.map(f => [f.instituicao, f.curso, f.inicio, f.fim]), [['Universidade Exemplo', 'Bacharelado, Sistemas de Informação', '2010', '2014'], ['Escola Técnica Fictícia', 'Técnico em Redes', '2008', '2009']]);
  assert.deepStrictEqual(r.certificacoes.map(c => c.nome), ['Microsoft Certified: Azure Administrator Associate', 'AWS Certified Solutions Architect – Associate', 'ITIL 4 Foundation']);
  assert.strictEqual(r.certificacoes[1].emissor, '');
  assert.deepStrictEqual(r.idiomas, [{ idioma: 'Inglês', nivel: 'Avançado' }, { idioma: 'Português', nivel: 'Nativo' }, { idioma: 'Espanhol', nivel: 'Básico' }]);
  assert.deepStrictEqual(r.competencias, ['Microsoft Azure', 'Active Directory', 'VMware vSphere']);
});

// ---------- 2. Currículo comum (cabeçalho no topo) ----------
const cv = `Beltrana Exemplo Souza
Analista de Segurança da Informação
Niterói, RJ
beltrana@exemplo.com · github.com/beltrana-exemplo
OBJETIVO:
Atuar com segurança de redes e resposta a incidentes.
EXPERIÊNCIA PROFISSIONAL
Analista de Segurança Pleno - Empresa Fictícia Ltda
01/2022 – Atual
Monitoramento no SIEM e resposta a incidentes.
Tecnologias: Splunk, Fortinet, CrowdStrike
Analista de Redes Júnior - Provedor Exemplo
03/2019 – 12/2021
Configuração de switches e roteadores.
FORMAÇÃO
Tecnólogo em Redes de Computadores — Faculdade Exemplo (2016 – 2018)
CERTIFICAÇÕES
CompTIA Security+ - CompTIA (2022)
Válida até 12/2025
CCNA - Cisco (2020)
HABILIDADES
Firewall, SIEM, Linux; Python
IDIOMAS
Inglês - avançado`;
t('Currículo comum: cabeçalho, experiências e tecnologias', () => {
  const r = D.analisarCurriculo(cv, 'curriculo');
  assert.strictEqual(r.nome_exibicao, 'Beltrana Exemplo Souza');
  assert.strictEqual(r.titulo, 'Analista de Segurança da Informação');
  assert.deepStrictEqual([r.cidade, r.uf], ['Niterói', 'RJ']);
  assert.strictEqual(r.github_url, 'https://github.com/beltrana-exemplo');
  assert.strictEqual(r.resumo, 'Atuar com segurança de redes e resposta a incidentes.');
  assert.deepStrictEqual(r.experiencias.map(e => [e.cargo, e.empresa, e.inicio, e.fim, e.atual]), [['Analista de Segurança Pleno', 'Empresa Fictícia Ltda', '2022-01', '', true], ['Analista de Redes Júnior', 'Provedor Exemplo', '2019-03', '2021-12', false]]);
  assert.deepStrictEqual(r.experiencias[0].tecnologias, ['Splunk', 'Fortinet', 'CrowdStrike']);
  assert.strictEqual(r.origem.experiencias, 'curriculo');
});
t('Currículo comum: certificações com validade, formação, idiomas', () => {
  const r = D.analisarCurriculo(cv, 'curriculo');
  assert.deepStrictEqual(r.certificacoes.map(c => [c.nome, c.emissor, c.obtida_em, c.valida_ate]), [['CompTIA Security+', 'CompTIA', '2022', '2025-12'], ['CCNA', 'Cisco', '2020', '']]);
  assert.strictEqual(r.formacao.length, 1); assert.strictEqual(r.formacao[0].inicio, '2016');
  assert.deepStrictEqual(r.competencias, ['Firewall', 'SIEM', 'Linux', 'Python']);
  assert.deepStrictEqual(r.idiomas, [{ idioma: 'Inglês', nivel: 'Avançado' }]);
});
t('Texto vazio não inventa nada', () => {
  const r = D.analisarCurriculo('', 'curriculo');
  assert.ok(D.resumoAchado(r).vazio); assert.deepStrictEqual(r.origem, {});
});
t('Datas e períodos', () => {
  assert.strictEqual(D.dataDe('janeiro de 2020'), '2020-01'); assert.strictEqual(D.dataDe('Jan/2019'), '2019-01'); assert.strictEqual(D.dataDe('o momento'), 'atual');
  assert.deepStrictEqual(D.periodoDe('Jan 2019 - Present (5 years)'), { inicio: '2019-01', fim: '', atual: true });
  assert.strictEqual(D.periodoDe('Analista de Suporte - Empresa'), null);
});

// ---------- 3. Perfil: mesclar, validade, texto para os agentes ----------
t('Mesclar não duplica e marca a origem', () => {
  const a = D.analisarCurriculo(linkedin, 'linkedin');
  const p1 = D.mesclar({ nome_exibicao: 'Fulano', competencias: ['Active Directory', 'Bash'], origem: { nome_exibicao: 'voce' } }, a, { nome_exibicao: false });
  assert.strictEqual(p1.nome_exibicao, 'Fulano'); assert.strictEqual(p1.origem.nome_exibicao, 'voce');
  assert.deepStrictEqual(p1.competencias, ['Active Directory', 'Bash', 'Microsoft Azure', 'VMware vSphere']);
  const p2 = D.mesclar(p1, a); assert.strictEqual(p2.experiencias.length, 3); assert.strictEqual(p2.origem.experiencias, 'linkedin');
});
t('Certificação válida, vencida e sem validade', () => {
  assert.strictEqual(D.situacaoCert({ valida_ate: '2026-12' }, '2026-12-17'), 'valida');
  assert.strictEqual(D.situacaoCert({ valida_ate: '2025-12' }, '2026-12-17'), 'vencida');
  assert.strictEqual(D.situacaoCert({}, '2026-12-17'), 'sem_validade');
});
t('Texto para as colunas lidas pelos agentes', () => {
  const p = D.mesclar(D.PERFIL_VAZIO(), D.analisarCurriculo(cv, 'curriculo'));
  const x = D.identidadeTexto(p);
  assert.strictEqual(x.nome, 'Beltrana Exemplo Souza');
  assert.ok(x.resumo.includes('Experiência:\n- Analista de Segurança Pleno, Empresa Fictícia Ltda (jan 2022 – atual)'));
  assert.ok(x.certificacoes.includes('CompTIA Security+ — CompTIA (válida até dez 2025)'));
  assert.ok(x.competencias.includes('Idiomas: Inglês (Avançado)'));
  const g = D.perfilParaGravar(Object.assign(p, { uf: 'XX', linkedin_url: 'javascript:alert(1)', senioridade: 'Pleno' }));
  assert.strictEqual(g.uf, null); assert.strictEqual(g.linkedin_url, null); assert.strictEqual(g.senioridade, 'Pleno');
  assert.ok(!('niveis' in g), 'níveis de busca nunca entram no perfil');
});

// ---------- 4. Onboarding: ramificação ----------
t('Caminho do zero, só remoto, piloto sem automação', () => {
  const r = { comecar: 'zero', setor: 'Tecnologia', senioridade: 'Júnior', modalidades: ['Remoto'] };
  const l = D.passos(r, { piloto: true });
  assert.deepStrictEqual(l, ['comecar', 'quem', 'setor', 'area', 'senioridade', 'ferramentas', 'modalidade', 'regime', 'pretensao', 'portais', 'pronto']);
});
t('Fora de TI: pergunta o cargo, não a especialidade', () => {
  const r = { comecar: 'zero', setor: 'Saúde', senioridade: 'Pleno', modalidades: ['Presencial'] };
  const l = D.passos(r);
  assert.ok(l.includes('cargos') && !l.includes('area'));
  assert.ok(!D.niveisPara('Saúde').includes('Arquitetura') && D.niveisPara('Tecnologia').includes('Arquitetura'));
  assert.deepStrictEqual(D.outrosNiveis('Especialista', 'Saúde'), ['Sênior']);
  assert.strictEqual(D.sugerirPretensao('Saúde', 'Pleno'), null, 'sem tabela fora de TI: não chuta');
  const p = D.montarRevisao({}, { setor: 'Saúde', area: 'Saúde', cargos: ['Técnica de Enfermagem', 'técnica de enfermagem'], senioridade: 'Pleno', modalidades: ['Presencial'], regime: 'CLT', pretensao: { modo: 'inteligente' }, automacao: 'aprovar' }, { nome_exibicao: 'X Y' }, { comPortais: true });
  assert.deepStrictEqual([p.areas, p.termos_personalizados, p.portais, p.mba_concluido, p.candidaturas_automaticas, p.escopo], [['Saúde'], ['Técnica de Enfermagem'], null, null, false, 'brasil']);
  assert.deepStrictEqual(D.faltasRevisao(p), []);
});
t('Barra por etapas nunca anda para trás', () => {
  const r = { comecar: 'curriculo', setor: 'Tecnologia', senioridade: 'Pleno', modalidades: ['Híbrido'], regime: 'CLT' };
  let ant = -1; for (const p of D.passos(r)) { const s = D.etapas(r, p).reduce((a, e) => a + e.fracao, 0); assert.ok(s >= ant, p); ant = s; }
  assert.deepStrictEqual(D.etapas(r, 'quem').map(e => e.nome), ['Você', 'Sua busca', 'Condições', 'Automação']);
  assert.ok(D.etapas(r, 'pronto').every(e => e.fracao === 1));
});
t('Ferramentas: chaves normalizadas, sem nível de fábrica e nada fixo de TI', () => {
  assert.strictEqual(D.chaveFerramenta('  Terraform '), 'terraform'); assert.strictEqual(D.chaveFerramenta('Microsoft Azure'), 'azure'); assert.strictEqual(D.chaveFerramenta('Conciliação  Bancária'), 'conciliacao bancaria');
  assert.deepStrictEqual(D.itensValidos({ Terraform: 'estudei', fortinet: 'pratica', x: 'talvez', y: { a: 1 } }), { terraform: 'estudei', fortinet: 'pratica' });
  assert.deepStrictEqual(D.itensValidos([1]), {});
  const f = D.sugerirFerramentas({ competencias: ['Pacote contábil', 'Excel'], experiencias: [] }, 'Finanças', { sap: 'dominio' });
  assert.deepStrictEqual(f.slice(0, 3).map(x => [x.chave, x.rotulo]), [['sap', 'SAP'], ['pacote contabil', 'Pacote contábil'], ['excel', 'Excel']]);
  assert.ok(f.every(x => !('nivel' in x))); assert.strictEqual(new Set(f.map(x => x.chave)).size, f.length);
  for (const a of D.AREAS) assert.ok((D.FERRAMENTAS[a] || []).length >= 5, 'faltam fichas em ' + a);
});
t('Palpite de área e nível pelo currículo', () => {
  const g = (cargo) => D.palpite({ cargo_atual: cargo });
  assert.deepStrictEqual(g('Técnica de Enfermagem'), { area: 'Saúde', nivel: undefined });
  assert.deepStrictEqual(g('Coordenadora Administrativa'), { area: 'Administração', nivel: 'Coordenação' });
  assert.deepStrictEqual(g('Analista de Infraestrutura Sênior'), { area: 'Infraestrutura', nivel: 'Sênior' });
  assert.deepStrictEqual(g('Analista de Redes Sociais Pleno'), { area: 'Marketing', nivel: 'Pleno' });
  assert.deepStrictEqual(D.palpite({}), {});
});
t('Currículo fora de TI, com rótulos e dados pessoais no topo', () => {
  const r = D.analisarCurriculo(`MARIA MODELO DA SILVA
Brasileira, 34 anos, casada
Rua das Flores, 10 - Centro
Telefone: (31) 90000-0000
Belo Horizonte - MG
OBJETIVO
Atuar como técnica de enfermagem.
EXPERIÊNCIA PROFISSIONAL
Empresa: Hospital Modelo
Cargo: Técnica de Enfermagem
Período: 03/2019 a 05/2022
Atividades: Curativos e medicação.
Clínica Exemplo (06/2022 - atual)
Atendimento e triagem.
ESCOLARIDADE
Curso Técnico em Enfermagem - Escola Modelo (2017 - 2018)`, 'curriculo');
  assert.strictEqual(r.nome_exibicao, 'MARIA MODELO DA SILVA'); assert.ok(!/anos|casada|Rua|Telefone/i.test(r.titulo), r.titulo);
  assert.deepStrictEqual([r.cidade, r.uf], ['Belo Horizonte', 'MG']);
  assert.deepStrictEqual([r.experiencias[0].empresa, r.experiencias[0].cargo, r.experiencias[0].inicio, r.experiencias[0].fim, r.experiencias[0].descricao], ['Hospital Modelo', 'Técnica de Enfermagem', '2019-03', '2022-05', 'Curativos e medicação.'], JSON.stringify(r.experiencias));
  assert.ok(r.experiencias[1] && r.experiencias[1].atual && /Clínica Exemplo/.test(r.experiencias[1].cargo + r.experiencias[1].empresa), JSON.stringify(r.experiencias));
});
t('Caminho com LinkedIn, Pleno e híbrido', () => {
  const r = { comecar: 'linkedin', setor: 'Tecnologia', senioridade: 'Pleno', modalidades: ['Híbrido', 'Remoto'] };
  const l = D.passos(r);
  assert.ok(l.includes('importar') && l.includes('outros_niveis') && l.includes('cidade') && l.includes('automacao'));
  assert.strictEqual(D.proximo(r, 'comecar'), 'importar'); assert.strictEqual(D.anterior(r, 'quem'), 'importar');
  assert.strictEqual(D.proximo(r, 'modalidade'), 'cidade');
  assert.strictEqual(D.proximo(Object.assign({}, r, { modalidades: ['Remoto'] }), 'modalidade'), 'regime');
});
t('Progresso recalculado pela resposta', () => {
  const a = D.progresso({ comecar: 'zero' }, 'quem'), b = D.progresso({ comecar: 'curriculo' }, 'quem');
  assert.strictEqual(a.total + 1, b.total); assert.strictEqual(b.atual, a.atual + 1);
  assert.strictEqual(D.progresso({}, 'pronto').fracao, 1);
  assert.strictEqual(D.retomar({ comecar: 'zero' }, 'importar'), 'comecar');
  assert.strictEqual(D.retomar({ comecar: 'curriculo' }, 'quem'), 'importar', 'importação não confirmada recomeça na importação');
  assert.strictEqual(D.retomar({ comecar: 'curriculo', _confirmado: true }, 'quem'), 'quem');
  assert.strictEqual(D.retomar({ comecar: 'zero' }, 'regime'), 'regime');
});
t('Níveis vizinhos e quando a pergunta some', () => {
  assert.deepStrictEqual(D.outrosNiveis('Júnior'), []); assert.deepStrictEqual(D.outrosNiveis('Sênior'), ['Pleno', 'Especialista']);
  assert.ok(!D.passos({ senioridade: 'Júnior' }).includes('outros_niveis'));
  assert.ok(!D.podePular('area') && D.podePular('outros_niveis') && D.podePular('pretensao'));
  assert.strictEqual(D.validarPasso('area', {}), 'Escolha a sua especialidade.');
  assert.strictEqual(D.validarPasso('quem', {}, { nome_exibicao: ' ' }), 'Diga como quer ser chamado.');
});
t('Sugestão de pretensão', () => {
  const s = D.sugerirPretensao('Cloud', 'Sênior');
  assert.deepStrictEqual(s.clt, [10000, 14500]); assert.deepStrictEqual(s.pj, [14000, 20000]);
  assert.strictEqual(D.validarPasso('pretensao', { regime: 'CLT', pretensao: { modo: 'faixa', clt: [9000, 8000] } }), 'Na faixa CLT, o mínimo precisa ser menor que o máximo.');
});
t('Revisão de busca no mesmo formato do perfil', () => {
  const ant = { nome: 'Antigo', areas: ['Redes'], cv_principal: 'cv.pdf', resposta_empresa: 'nao_salvo_contrario', termos_personalizados: ['SRE'], mba_concluido: true, escopo: 'rj_metropolitano' };
  const r = { area: 'Cloud', areas: ['Redes'], senioridade: 'Sênior', outros_niveis: ['Pleno'], modalidades: ['Híbrido', 'Remoto'], cidade: { label: 'Barra da Tijuca, Rio de Janeiro, RJ, Brasil', lat: -23, lon: -43.3, id: 'R:1' }, raio: 32, regime: 'ambos', pretensao: { modo: 'faixa', clt: [10000, 14000], pj: [14000, 20000] }, portais: ['gupy'], automacao: 'sim' };
  const p = D.montarRevisao(ant, r, { nome_exibicao: 'Fulano Exemplo', titulo: 'SRE' }, { comPortais: true });
  assert.deepStrictEqual([p.nome, p.areas, p.niveis, p.regimes, p.modalidades, p.escopo], ['Fulano Exemplo', ['Cloud', 'Redes'], ['Sênior', 'Pleno'], ['CLT', 'PJ'], ['Remoto', 'Híbrido'], 'rj_metropolitano']);
  assert.deepStrictEqual([p.raio_km, p.origem_geo_fonte, p.salario_modo, p.clt_min, p.pj_max], [30, 'photon_osm', 'faixa', 10000, 20000]);
  assert.deepStrictEqual([p.cv_principal, p.resposta_empresa, p.mba_concluido, p.candidaturas_automaticas, p.portais, p.termos_personalizados], ['cv.pdf', 'nao_salvo_contrario', true, true, ['gupy'], ['SRE']]);
  assert.deepStrictEqual(D.faltasRevisao(p), []);
  const remoto = D.montarRevisao({}, { area: 'Dados', senioridade: 'Pleno', modalidades: ['Remoto'], regime: 'PJ', cidade: { label: 'Recife' }, raio: 50, automacao: 'sim' }, { nome_exibicao: 'X Y' }, { piloto: true });
  assert.deepStrictEqual([remoto.escopo, remoto.raio_km, remoto.origem_distancia, remoto.salario_modo, remoto.candidaturas_automaticas, 'portais' in remoto], ['brasil', null, '', 'inteligente', false, false]);
  const fora = D.montarRevisao({}, { area: 'Dados', senioridade: 'Pleno', modalidades: ['Presencial'], regime: 'CLT', cidade: { label: 'Recife, PE' } }, { nome_exibicao: 'X Y' });
  assert.deepStrictEqual([fora.escopo, fora.localidades, fora.raio_km], ['personalizado', 'Recife, PE', null]);
});
t('Refazer: respostas vêm da última busca, a senioridade vem do perfil', () => {
  const r = D.respostasDeRevisao({ areas: ['Cloud', 'Redes'], niveis: ['Júnior', 'Pleno', 'Sênior'], modalidades: ['Remoto'], regimes: ['CLT', 'PJ'], salario_modo: 'inteligente', candidaturas_automaticas: false, portais: null }, { senioridade: 'Sênior' });
  assert.deepStrictEqual([r.area, r.senioridade, r.outros_niveis, r.regime, r.automacao, r.portais], ['Cloud', 'Sênior', ['Júnior', 'Pleno'], 'ambos', 'aprovar', undefined]);
  assert.strictEqual(D.respostasDeRevisao({ niveis: ['Júnior'] }, {}).senioridade, undefined, 'nível de busca não vira senioridade');
});

// ---------- 5. PDF: leitura do texto (arquivo gerado pelo Chromium, com fontes subconjunto e ToUnicode) ----------
const amostra = path.join(__dirname, 'amostras', 'curriculo-ficticio.pdf');
// ---------- Currículo em PDF e o que um recrutador veria ----------
const CV = require(path.join(__dirname, '..', 'app', 'perfil-cv.js'));
const FICTICIO = { nome_exibicao: 'Ciclana Exemplo Prado', titulo: 'Coordenadora de Operações (Turno A) \\ Logística', cidade: 'Recife', uf: 'PE', resumo: 'Organizo operações há “dez” anos — com ênfase em prazo… 🚚\n\nLigue (81) 90000-0000 ou escreva para pessoa@exemplo.com.',
  experiencias: Array.from({ length: 9 }, (_, i) => ({ empresa: 'Empresa Exemplo ' + i, cargo: 'Coordenadora de Operações', inicio: (2024 - i) + '-01', fim: (2024 - i) + '-12', atual: false, local: 'Recife, PE', descricao: '• Reduzi o prazo de entrega em 18%.\n- ' + 'Conduzi a equipe da manhã com metas semanais. '.repeat(6), tecnologias: ['Excel', 'SAP'] })),
  formacao: [{ instituicao: 'Faculdade Exemplo', curso: 'Administração', inicio: '2010', fim: '2014' }], certificacoes: [{ nome: 'Certificação Exemplo', emissor: 'Emissor', obtida_em: '', valida_ate: '2020-01', codigo: 'SEGREDO-1' }], idiomas: [{ idioma: 'Inglês', nivel: 'Avançado' }], competencias: ['Negociação', 'Excel'], linkedin_url: 'https://www.linkedin.com/in/pessoa-ficticia' };
t('duração: só com o ano a conta é aproximada', () => {
  assert.strictEqual(D.duracao({ inicio: '2009', fim: '2021' }), 'cerca de 12 anos'); assert.strictEqual(D.duracao({ inicio: '2021-03', fim: '2022-03' }), '1 ano e 1 mês');
  assert.strictEqual(D.duracao({ inicio: '2026-11', atual: true }, '2026-12-22'), '2 meses'); assert.strictEqual(D.duracao({ inicio: '2024', fim: '2024' }), '');
});
t('experiências ao mesmo tempo: diz com quem e não soma em dobro', () => {
  const l = [{ empresa: 'Alfa', inicio: '2023-03', fim: '2026-08' }, { empresa: 'Beta', inicio: '2024-10', fim: '2025-05' }, { empresa: 'Gama', inicio: '2021-03', fim: '2022-03' }];
  assert.deepStrictEqual(l.map((_, i) => D.emParalelo(l, i)), [[], ['Alfa'], []]); assert.strictEqual(D.tempoTotal(l), '4 anos e 7 meses'); // 42 + 13, sem os 8 da Beta
  const duas = [{ empresa: 'Alfa', inicio: '2025-01', atual: true }, { empresa: 'Beta', inicio: '2025-01', atual: true }]; assert.deepStrictEqual(duas.map((_, i) => D.emParalelo(duas, i, '2026-12-22')), [[], ['Alfa']]); assert.strictEqual(D.tempoTotal(duas, '2026-12-22'), '2 anos');
  const troca = [{ empresa: 'Alfa', inicio: '2020-01', fim: '2022-03' }, { empresa: 'Beta', inicio: '2022-03', fim: '2023-01' }]; assert.deepStrictEqual(D.emParalelo(troca, 1), [], 'mês da troca não é paralelo');
  assert.strictEqual(D.tempoTotal(l.concat({ empresa: 'Delta', inicio: '2009', fim: '2021' })), 'cerca de 17 anos'); assert.strictEqual(D.tempoTotal([{ inicio: '' }]), '');
  assert.deepStrictEqual(D.emParalelo([{ empresa: 'Alfa', inicio: '2020-01', atual: true }, { empresa: 'alfa', inicio: '2021-01', atual: true }], 1, '2026-12-22'), [], 'promoção na mesma empresa não é paralelo');
});
t('recrutador: contato no texto some, campo privado não passa, números comuns ficam', () => {
  const r = D.perfilPublico(Object.assign({ telefone: '81900000000', cpf: 'x', pretensao: 9, foto_url: 'https://x.y/z' }, FICTICIO)), j = JSON.stringify(r);
  assert(!/90000|pessoa@|SEGREDO|cpf|telefone|pretensao|x\.y/.test(j), j); assert(r.resumo.includes('[contato oculto]')); assert.strictEqual(r.experiencias.length, 9);
  const s = '3.000 servidores, 80.000 usuários, 2019-2020, R$ 1.250.000'; assert.strictEqual(D.semContato(s), s);
  assert.strictEqual(FICTICIO.certificacoes[0].codigo, 'SEGREDO-1', 'o perfil original não muda');
});
t('PDF: estrutura, posições e páginas', () => {
  const b = Buffer.from(CV.gerar(FICTICIO, { D, email: 'pessoa@exemplo.com', modalidades: ['Remoto'], ferramentas: ['Excel', 'Power BI'], hoje: '2026-12-22' })), s = b.toString('latin1');
  assert(s.startsWith('%PDF-1.4') && s.endsWith('%%EOF\n')); assert(/^[\x00-\x7f]*$/.test(s));
  const x = +/startxref\n(\d+)/.exec(s)[1]; assert.strictEqual(s.slice(x, x + 4), 'xref');
  [...s.slice(x).matchAll(/^(\d{10}) 00000 n /gm)].forEach((m, i) => assert(s.slice(+m[1]).startsWith((i + 1) + ' 0 obj'), 'objeto ' + (i + 1)));
  for (const m of s.matchAll(/\/Length (\d+) >>\nstream\n/g)) assert.strictEqual(s.substr(m.index + m[0].length + +m[1], 10), '\nendstream');
  assert(+/\/Count (\d+)/.exec(s)[1] >= 2); assert(s.includes('/URI (https://www.linkedin.com/in/pessoa-ficticia)'));
  assert(s.includes('(Turno A\\) \\\\ Log'), 'parênteses e barra escapados'); assert.strictEqual((s.match(/Excel ·|Excel \\267 SAP/g) || []).length >= 1, true); assert(s.includes('Power BI')); assert(!s.includes('Excel \\267 Excel'));
  for (const m of s.matchAll(/ ([\d.]+) ([\d.]+) Td/g)) assert(+m[2] > 20 && +m[2] < 842 && +m[1] >= 47, m[0]);
  if (process.env.PDF_SAIDA) fs.writeFileSync(process.env.PDF_SAIDA, b);
});
t('PDF: linha nenhuma passa da margem, nem com palavra gigante; perfil vazio não quebra', () => {
  for (const l of CV.quebrar('a '.repeat(80) + 'W'.repeat(400) + ' fim', 10, false, 499)) assert(CV.largura(l, 10, false) <= 499.01, l);
  assert(CV.gerar({}, { D }).length > 500); assert.strictEqual(CV.nomeArquivo({ nome_exibicao: 'José da Silva/..' }), 'Curriculo-Jose-da-Silva.pdf'); assert.strictEqual(CV.nomeArquivo({}), 'Curriculo-DASSH-Talent.pdf');
});

(async () => {
  const lido = await PDF.textoDoPdf(new Uint8Array(CV.gerar(FICTICIO, { D, email: 'pessoa@exemplo.com', hoje: '2026-12-22' }))); for (const x of ['Ciclana Exemplo Prado', 'Experiência', 'há “dez” anos — com ênfase em prazo…', 'Certificação Exemplo']) assert(lido.includes(x), x + '\n' + lido.slice(0, 600)); ok++;
  if (fs.existsSync(amostra)) {
    const texto = await PDF.textoDoPdf(new Uint8Array(fs.readFileSync(amostra)));
    const r = D.analisarCurriculo(texto, 'curriculo');
    t('PDF: texto extraído com acentos e seções', () => {
      assert.ok(/Ciclana Exemplo Prado/.test(texto), texto.slice(0, 300));
      assert.strictEqual(r.nome_exibicao, 'Ciclana Exemplo Prado');
      assert.strictEqual(r.titulo, 'Engenheira de Confiabilidade (SRE)');
      assert.ok(r.experiencias.length >= 2, JSON.stringify(r.experiencias));
      assert.strictEqual(r.experiencias[0].empresa, 'Nuvem Fictícia Ltda');
      assert.ok(r.competencias.includes('Kubernetes'));
      assert.ok(r.certificacoes.some(c => /Kubernetes Administrator/.test(c.nome)));
    });
  } else console.log('(amostra de PDF ausente: pulei a leitura de PDF)');
  await assert.rejects(PDF.textoDoPdf(new TextEncoder().encode('não é pdf')), /não é um PDF/);
  // PDF quebrado, protegido, sem texto e com ASCII85: sempre uma frase para a pessoa, nunca erro técnico.
  const enc = t => new TextEncoder().encode(t);
  const minimo = (extra, cont, filtro) => enc('%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\n3 0 obj<</Type/Page/Contents 4 0 R/Resources<</Font<</F1 5 0 R>>>>>>endobj\n4 0 obj<<' + (filtro || '') + '/Length ' + cont.length + '>>stream\n' + cont + '\nendstream endobj\n5 0 obj<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>endobj\ntrailer<</Root 1 0 R' + extra + '>>');
  await assert.rejects(PDF.textoDoPdf(minimo('/Encrypt 9 0 R', 'BT ET')), /protegido/);
  await assert.rejects(PDF.textoDoPdf(minimo('', 'BT ET')), /Não encontrei texto/);
  await assert.rejects(PDF.textoDoPdf(enc('%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R')), /Cole o texto/);
  const linha = 'BT /F1 12 Tf 20 700 Td (Joana Modelo Exemplo) Tj 0 -20 Td (Assistente administrativa) Tj ET';
  const a85 = t => { let o = ''; for (let i = 0; i < t.length; i += 4) { const g = t.slice(i, i + 4), n = g.length; let v = 0; for (let k = 0; k < 4; k++) v = v * 256 + (k < n ? g.charCodeAt(k) : 0); let c = ''; for (let k = 0; k < 5; k++) { c = String.fromCharCode(33 + v % 85) + c; v = Math.floor(v / 85); } o += c.slice(0, n + 1); } return o + '~>'; };
  assert.strictEqual(await PDF.textoDoPdf(minimo('', linha)), 'Joana Modelo Exemplo\nAssistente administrativa');
  assert.strictEqual(await PDF.textoDoPdf(minimo('', a85(linha), '/Filter/ASCII85Decode')), 'Joana Modelo Exemplo\nAssistente administrativa');
  ok += 6;
  console.log('perfil-onboarding: ' + ok + ' verificações passaram');
})().catch(e => { console.error(e); process.exit(1); });
