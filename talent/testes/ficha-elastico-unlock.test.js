// Testes das funções puras da frente C (dados falsos): node talent/testes/ficha-elastico-unlock.test.js
'use strict';
const assert = require('assert');
const path = require('path');
const app = f => require(path.join(__dirname, '..', 'app', f));
const E = app('elastico.js'), F = app('ficha.js'), U = app('unlock.js');

(async () => {
  // ---------- elástico ----------
  assert.strictEqual(E.resistencia(0), 0);
  assert.strictEqual(E.resistencia(-30), 0);
  let antes = 0;
  for (let d = 10; d <= 3000; d += 10) { const r = E.resistencia(d); assert.ok(r > antes && r < E.ALCANCE, 'cresce e nunca passa do alcance'); antes = r; }
  assert.ok(E.resistencia(40) / 40 > E.resistencia(400) / 400, 'resistência progressiva');
  assert.ok(E.resistencia(160) >= E.LIMIAR && E.resistencia(110) < E.LIMIAR, 'limiar com ~120–160 px de dedo');
  assert.strictEqual(E.decidirModo({ dy: 3, dx: 0, topo: true, fim: false }), undefined);
  assert.strictEqual(E.decidirModo({ dy: 20, dx: 2, topo: true, fim: false }), 'cima');
  assert.strictEqual(E.decidirModo({ dy: -20, dx: 2, topo: false, fim: true }), 'baixo');
  assert.strictEqual(E.decidirModo({ dy: 20, dx: 2, topo: false, fim: true }), null, 'no meio da lista é rolagem normal');
  assert.strictEqual(E.decidirModo({ dy: 10, dx: 30, topo: true, fim: true }), undefined, 'gesto horizontal não estica');
  assert.strictEqual(E.deveAtualizar('cima', E.LIMIAR), true);
  assert.strictEqual(E.deveAtualizar('baixo', 999), false, 'de baixo para cima nunca atualiza');
  assert.strictEqual(E.progresso(E.LIMIAR * 2), 1);

  // ---------- ficha ----------
  const vaga = { chave: 'v|gupy|1', id_vaga: '1', id_candidatura: '77', link: 'https://x.gupy.io/jobs/1', origens: ['Gupy:app:77', 'Legado:C0001'],
    ficha: { local: 'Centro, Rio de Janeiro', modalidade: 'Presencial', salario_anunciado: 'R$ 4.000 a R$ 5.000', pretensao_enviada: 'R$ 4.500 CLT', etapa: 'Teste online', funcoes: 'x'.repeat(500) } };
  const linhas = [
    { updated_at: '2026-12-10', status: 'enviada_confirmada', evidencia_url: 'https://x.gupy.io/candidates/applications/77', dados: { modelo: 'Híbrido', regime: 'CLT', beneficios: 'VR, VT', pendencia: 'Responder teste até sexta', proxima_acao: 'Fazer o teste' } },
    { updated_at: '2026-12-01', status: 'triagem', dados: { regime: 'PJ', jornada: '8h às 17h', pendencias_candidato: [{ status: 'aguardando', pergunta: 'Tem CNH?' }, { status: 'respondida', pergunta: 'Já respondida' }] } }
  ];
  const f = F.montar(vaga, linhas);
  assert.strictEqual(f.campos.modalidade, 'Presencial', 'ficha do banco vale primeiro');
  assert.strictEqual(f.campos.regime, 'CLT', 'diário completa com a linha mais recente');
  assert.strictEqual(f.campos.jornada, '8h às 17h');
  assert.strictEqual(f.campos.beneficios, 'VR, VT');
  assert.strictEqual(f.campos.proximo_passo, 'Fazer o teste', 'sinônimo proxima_acao');
  assert.strictEqual(f.campos.funcoes.length, 400, 'funções no limite do contrato');
  assert.strictEqual(f.campos.requisitos, '', 'campo ausente fica vazio (a tela mostra "Não informados")');
  assert.strictEqual(f.campos.recibo_url, 'https://x.gupy.io/candidates/applications/77', 'recibo do envio confirmado');
  assert.strictEqual(f.campos.descricao_url, 'https://x.gupy.io/jobs/1');
  assert.deepStrictEqual(f.pendencias, ['Responder teste até sexta', 'Tem CNH?']);
  assert.ok(f.ids.some(([k, v]) => k === 'Inscrição' && v === '77'));
  const antigo = F.montar({ chave: 'a' }, [{ dados: { pretensao_brl_mes: 9000, regime: 'CLT', link: 'javascript:alert(1)' } }]);
  assert.ok(/9\.000/.test(antigo.campos.pretensao_enviada) && antigo.campos.pretensao_enviada.endsWith('CLT'), 'pretensão numérica antiga vira texto com regime');
  assert.strictEqual(antigo.campos.descricao_url, '', 'link que não é https é descartado');
  assert.strictEqual(F.montar({}, []).campos.salario_anunciado, '', 'nada inventado');
  assert.strictEqual(F.montar({}, [{ dados: { agente: 'executor' } }]).campos.agente, '', 'rótulo cru do diário não vira autoria');
  assert.ok(F.corpo(F.montar({ ficha: { agente: 'Duet' } }, []), esc).includes('Quem inscreveu'), 'mostra quem inscreveu');
  assert.ok(!F.corpo(F.montar({}, []), esc).includes('Quem inscreveu'), 'sem prova, não mostra a linha');
  assert.strictEqual(F.compararSalario('R$ 4.000 a R$ 5.000', 'R$ 4.500 CLT').situacao, 'dentro');
  assert.strictEqual(F.compararSalario('R$ 4.000', 'R$ 6 mil').situacao, 'acima');
  assert.strictEqual(F.compararSalario('Não divulgado', 'R$ 4.500'), null);
  assert.strictEqual(F.compararSalario('R$ 50 por hora', 'R$ 9.000'), null);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const html = F.corpo(F.montar({ ficha: { local: '<script>x</script>' } }, []), esc);
  assert.ok(!html.includes('<script>') && html.includes('&lt;script&gt;') && html.includes('Não divulgado'), 'escapa e marca ausentes');

  // ---------- cifra do acesso salvo ----------
  const s = globalThis.crypto.subtle;
  const chave = await s.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  const p = await U.cifrar(chave, { refresh_token: 'rt-teste' }, 'usuario-1');
  assert.ok(!Buffer.from(p.ct).toString().includes('rt-teste'), 'token não aparece em claro');
  assert.deepStrictEqual(await U.decifrar(chave, p, 'usuario-1'), { refresh_token: 'rt-teste' });
  await assert.rejects(U.decifrar(chave, p, 'usuario-2'), 'outro usuário (AAD) não abre');
  const outra = await s.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  await assert.rejects(U.decifrar(outra, p, 'usuario-1'), 'outra chave não abre');
  const prf = new Uint8Array(32).fill(7), sal = new Uint8Array(32).fill(3);
  const k1 = await U.chaveDePrf(prf, sal), k2 = await U.chaveDePrf(prf, sal);
  assert.deepStrictEqual(await U.decifrar(k2, await U.cifrar(k1, { refresh_token: 'x' }, 'u'), 'u'), { refresh_token: 'x' }, 'mesma saída PRF → mesma chave');
  const k3 = await U.chaveDePrf(new Uint8Array(32).fill(8), sal);
  await assert.rejects(U.decifrar(k3, await U.cifrar(k1, { refresh_token: 'x' }, 'u'), 'u'), 'outra biometria/passkey não abre');
  console.log('ok: elástico, ficha e cifra do acesso salvo');
})().catch(e => { console.error(e); process.exit(1); });
