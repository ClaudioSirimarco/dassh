// Regras de "O que o robô sabe de você" (dados falsos): node talent/testes/saber-logica.test.js
'use strict';
const assert = require('assert'), path = require('path');
const L = require(path.join(__dirname, '..', 'app', 'saber-logica.js')), F = require(path.join(__dirname, '..', 'app', 'fazer-logica.js'));
// ---------- o que a pergunta pede ----------
assert.deepStrictEqual(L.pedidos('Já usou Azure DevOps?'), ['ferramenta:azure devops'], 'nome comprido vence');
assert.deepStrictEqual(L.pedidos('Possui certificação CCNA (Cisco) ou HCNA?'), ['certificacao:ccna', 'certificacao:hcna'], 'pergunta de certificação não pede ferramenta');
assert.deepStrictEqual(L.pedidos('Aceita escala 12x36?'), ['escala_12x36']);
assert.deepStrictEqual(L.pedidos('Por que você quer trabalhar aqui?'), []);
for (const [k] of L.ferramentas) assert(/^[a-z0-9][a-z0-9 +#./_-]{0,59}$/.test(k), 'chave aceita pelo banco: ' + k);
// ---------- questionário ----------
const fatos = [{ assunto: 'ferramenta:docker', valor: 'nunca' }, { assunto: 'certificacao:cissp', valor: 'Sim' }];
const perguntas = [{ texto: 'Usou Docker e Terraform?' }, { texto: 'Tem prática com Terraform?', contexto: {} }, { texto: 'Conhece Ansible?', contexto: { plano: { v: 1 } } }];
let q = L.questionario({ fatos, perguntas, faltando: [{ assunto: 'pessoal:raca', abertas: 1, rotulo: 'Raça ou cor', opcoes: ['Parda', 'Prefiro não informar'] }, { assunto: 'ferramenta:terraform', abertas: 2, rotulo: 'Terraform', opcoes: ['nunca'] }, { assunto: 'documento:pai', abertas: 1, rotulo: 'pai', opcoes: [] }] });
assert.strictEqual(q.pedidos, 3); assert.strictEqual(q.grupos[0].nome, 'Nuvem e DevOps');
assert.deepStrictEqual([q.grupos[0].itens[0].rotulo, q.grupos[0].itens[0].abertas, q.grupos[0].itens[0].tipo], ['Terraform', 4, 'nivel'], 'soma o banco com o que ainda não tem plano');
const todos = q.grupos.flatMap(g => g.itens), acha = a => todos.find(i => i.assunto === a);
assert(!acha('ferramenta:docker') && !acha('certificacao:cissp'), 'o que já se sabe não volta'); assert.strictEqual(acha('ferramenta:ansible').abertas, 0, 'pergunta com plano é contada pelo banco');
assert.deepStrictEqual(acha('pessoal:raca').opcoes[0], ['Parda', 'Parda']); assert.strictEqual(acha('documento:pai').tipo, 'texto');
q = L.questionario({ fatos: [], perguntas: [], faltando: [] }); assert(q.pedidos === 0 && q.grupos.some(g => g.nome === 'Certificações') && q.grupos.every(g => !g.pedidos), 'sem plano e sem pergunta, ainda oferece ferramentas e certificações');
assert(!q.grupos.some(g => g.nome === 'Outras experiências'), 'assunto raro só aparece se alguém perguntar');
// ---------- gravar ----------
assert.deepStrictEqual(L.fatoNovo('certificacao:cissp', 'vencida'), { assunto: 'certificacao:cissp', valor: 'Não', vencida: true });
assert.strictEqual(L.escolhaDe(L.fatoNovo('certificacao:cissp', 'vencida')), 'vencida'); assert.strictEqual(L.escolhaDe(L.fatoNovo('certificacao:cissp', 'nao')), 'nao');
const relato = { assunto: 'ferramenta:docker', valor: 'pratica', longa: 'Montei imagens.', origem: 'x', data: 'y' };
assert.deepStrictEqual(L.fatoNovo('ferramenta:docker', 'dominio', relato), { assunto: 'ferramenta:docker', valor: 'dominio', longa: 'Montei imagens.', trabalho: true });
assert.deepStrictEqual(L.fatoNovo('ferramenta:docker', 'nunca', relato), { assunto: 'ferramenta:docker', valor: 'nunca' }, '"Nunca" não leva o relato antigo');
assert.deepStrictEqual(L.fatoNovo('pj', 'Não', { assunto: 'pj', valor: 'Sim', curta: 'Sim, aceito PJ.' }), { assunto: 'pj', valor: 'Não' }, 'a frase antiga sai junto');
assert.strictEqual(L.fatoNovo('ultimo_salario', 'R$ 9.500', { assunto: 'ultimo_salario', valor: 8000 }).valor, 9500);
assert.deepStrictEqual(L.fatoNovo('pj', null), { assunto: 'pj', valor: null });
// ---------- lista ----------
const k = L.conhecidos([...fatos, { assunto: 'documento:cpf', valor: '000.000.000-99' }, { assunto: 'regra:empresa', valor: 'nao_salvo_contrario' }, { assunto: 'pj', valor: null }]), linhas = k.flatMap(g => g.itens);
assert.strictEqual(linhas.length, 4); assert(!JSON.stringify(linhas.find(i => i.assunto === 'documento:cpf').texto).includes('000'), 'documento aparece escondido');
assert.strictEqual(linhas.find(i => i.assunto === 'regra:empresa').corrige, '');
// ---------- a aba Fazer enxerga os fatos ----------
assert.deepStrictEqual(F.lerNiveis([{ pergunta_id: 'experiencia_ferramentas', resposta: { itens: { docker: 'nunca', git: 'estudei' } }, criado_em: '1' }, { pergunta_id: 'fato:ferramenta:docker', resposta: { fato: { valor: 'pratica' } }, criado_em: '2' }, { pergunta_id: 'fato:ferramenta:git', resposta: { fato: { valor: null } }, criado_em: '3' }]), { docker: 'pratica' });
console.log('ok: o que o robô sabe (pedidos, questionário, gravação, lista)');
