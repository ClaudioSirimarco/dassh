// Cargo e empresa num padrão só: node talent/testes/titulos.test.js
'use strict';
const assert = require('assert');
const T = require('../app/titulos.js');
const CARGOS = {
  '12977564 - ANALISTA DE SUPORTE N2 PLENO': 'Analista de Suporte N2 Pleno',
  'ANALISTA DE SUPORTE TÉCNICO SR': 'Analista de Suporte Técnico Sênior',
  '22813-Analista Seguranca da informacao JR': 'Analista Segurança da Informação Júnior',
  'OUTSOURCING | ANALISTA DE SEGURANÇA DA INFORMAÇÃO III': 'Analista de Segurança da Informação III · Outsourcing',
  '13054097 - Sr. IT Security Analyst': 'Senior IT Security Analyst',
  'ANALISTA DEVOPS SÊNIOR - (VAGA AFIRMATIVA PCD)': 'Analista DevOps Sênior · Afirmativa PcD',
  'Administrador de Sistemas de Data Center - Vaga Exclusiva para Pessoas com Deficiência': 'Administrador de Sistemas de Data Center · Exclusiva PcD',
  'BANCO TALENTOS | PESSOA ANALISTA DE REDES III': 'Pessoa Analista de Redes III · Banco de Talentos',
  'Administrador de Banco PL/SQL': 'Administrador de Banco PL/SQL',
  'Arquiteto(a) de Segurança de Aplicações Sênior': 'Arquiteto(a) de Segurança de Aplicações Sênior',
  'Coordinador/a de SOC Security Operations Center': 'Coordinador/a de SOC Security Operations Center',
  'Coordenador de TI': 'Coordenador de TI', 'Analista de Suporte Junior (5)': 'Analista de Suporte Júnior', '🚀💙': '🚀💙', '': ''
};
for (const [a, b] of Object.entries(CARGOS)) assert.strictEqual(T.titulo(a) || a, b, a);
const EMPRESAS = { 'Conecte seu talento a projetos que impulsionam a pesquisa, a educação e a inovação no Brasil e no mundo. Vem para a RNP!': 'RNP',
  'DRATEC ENGENHARIA LTDA': 'Dratec Engenharia', '@novarotadooeste': 'Novarotadooeste', 'https://br.linkedin.com/company/imdepa': 'Imdepa', 'NTT DATA': 'NTT Data', PVAX: 'PVAX', iFood: 'iFood', 'Empresa confidencial': 'Empresa confidencial' };
for (const [a, b] of Object.entries(EMPRESAS)) assert.strictEqual(T.empresa(a), b, a);
// Aplicar de novo não muda; frase inteira é cortada; o aviso de vaga exclusiva sobrevive ao corte.
for (const a of Object.keys(CARGOS)) assert.strictEqual(T.titulo(T.titulo(a)), T.titulo(a), 'de novo: ' + a);
const frase = T.titulo('Estamos em busca de uma pessoa apaixonada por tecnologia que queira transformar o suporte da nossa empresa - Vaga exclusiva para PcD');
assert(frase.length <= 90 && frase.endsWith('Exclusiva PcD') && frase.includes('…'), frase);
// O texto do anúncio continua guardado, e linhas sem vaga passam intactas.
const l = T.linhas([{ vaga: 'ANALISTA NOC', empresa: 'GRUPO FUTURO' }, { outra: 1 }, null]);
assert.deepStrictEqual(l, [{ vaga: 'Analista NOC', vaga_original: 'ANALISTA NOC', empresa: 'Grupo Futuro', empresa_original: 'GRUPO FUTURO' }, { outra: 1 }, null]);
assert.strictEqual(T.linhas(null), null); assert.deepStrictEqual(T.linhas({ vaga: 'Coordenador de TI' }), { vaga: 'Coordenador de TI' });
console.log('ok: cargo e empresa padronizados');
