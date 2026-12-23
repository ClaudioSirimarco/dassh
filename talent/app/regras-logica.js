/* DASSH Talent — regras da busca: texto guardado <-> botões e chaves. Parte pura, sem tela e sem rede.
   O banco continua com os mesmos quatro textos (localidades, jornada, prioridades, exclusoes) e no formato que a nota lê (talent_priv.avaliar):
   · localidades: um nome de cidade por item, separados por ; (a nota procura o nome inteiro no local da vaga)
   · prioridades: as palavras presentes no título somam pontos
   · exclusoes: item de 1 a 3 palavras presente no título tira a vaga; frase maior é só leitura do analista
   · jornada: leitura do analista
   O que não for reconhecido vai inteiro para "Outra regra". Testes: node talent/testes/regras-logica.test.js */
(function (raiz, fabrica) {
  const api = fabrica();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else raiz.TalentRegras = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const chapado = t => String(t ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9+#]+/g, ' ').trim();
  const limpo = t => String(t ?? '').replace(/[ \t]+/g, ' ').trim();
  const palavras = t => { const c = chapado(t); return c ? c.split(' ') : []; };
  const unicos = l => { const v = new Set(), s = []; for (const x of l) { const k = chapado(x); if (k && !v.has(k)) { v.add(k); s.push(x); } } return s; };
  // Frases: quebra em linha, ponto e vírgula ou ponto final (não quebra "Node.js").
  const frases = t => String(t ?? '').split(/\n+|;|\.(?=\s|$)/).map(limpo).filter(Boolean);
  const juntar = (...l) => l.map(x => String(x ?? '').trim()).filter(Boolean).join('\n');

  // ---------- localidades ----------
  const FRASE_LOCAL = /\b(remot\w*|home office|hibrid\w*|presencia\w*|regiao|metropolitana|qualquer|tod[oa]s?|exceto|menos|nao|sem|ate|km|preferencia\w*|proxim\w*|elegivel|brasil)\b/;
  function lerLocal(texto, { escopo, remoto } = {}) {
    const cidades = [], outra = [];
    for (const bruto of String(texto ?? '').split(/[,;\n]/)) {
      const t = limpo(bruto).replace(/\.$/, ''), c = chapado(t); if (!c) continue;
      if (escopo === 'rj_metropolitano' && /^((a )?(cidade do )?rio de janeiro( e)? )?(a )?(sua )?regiao metropolitana( do rio( de janeiro)?)?$|^grande rio$/.test(c)) continue;
      if (escopo === 'brasil' && /^((em )?tod[oa]( o)? )?brasil( inteiro| todo)?$/.test(c)) continue;
      if (remoto && /^(trabalho )?(100 )?remoto( elegivel)?( ao| no| em| para| em todo o| para todo o)?( brasil)?$|^home office$/.test(c)) continue;
      if (FRASE_LOCAL.test(c) || c.split(' ').length > 5) outra.push(t); else cidades.push(t);
    }
    return { cidades: unicos(cidades), outra: outra.join('; ') };
  }
  const cidadeLimpa = t => limpo(String(t ?? '').replace(/[,;\n]+/g, ' ')).slice(0, 80);
  const escreverLocal = e => juntar(unicos((e.cidades || []).map(cidadeLimpa).filter(Boolean)).join('; '), e.outra);

  // ---------- jornada ----------
  const JORNADA = Object.freeze({
    carga: { nome: 'Carga', varios: true, opcoes: ['Período integral', 'Meio período'] },
    turno: { nome: 'Turno', varios: true, opcoes: ['Comercial', 'Manhã', 'Tarde', 'Noite'] },
    escala: { nome: 'Escala', varios: true, opcoes: ['Segunda a sexta', '5x2', '6x1', '12x36', 'Plantão', 'Sobreaviso', 'Fim de semana'] },
    viagem: { nome: 'Viagem', varios: false, opcoes: ['Não viajo', 'Às vezes', 'Com frequência'] },
    trajeto: { nome: 'Deslocamento', varios: false, opcoes: ['Até 30 minutos', 'Até 1 hora', 'Até 1h30', 'Sem limite de tempo'] }
  });
  const CONFIRMAR = 'Verificar carga, escala, deslocamento e disponibilidade específica; não presumir aceitação.';
  const RX_CONFIRMAR = /verificar carga,? escala,? deslocamento e disponibilidade( espec[ií]fica)?[;,.]? n[aã]o presumir aceita[cç][aã]o\.?/i;
  function lerJornada(texto) {
    const e = { carga: [], turno: [], escala: [], viagem: [], trajeto: [], confirmar: false, outra: '' }, outra = [];
    const t = String(texto ?? '').replace(RX_CONFIRMAR, () => { e.confirmar = true; return '\n'; });
    for (const linha of t.split('\n').map(limpo).filter(Boolean)) {
      const m = /^([^:]{3,20}):\s*(.+?)\.?$/.exec(linha), par = m && Object.entries(JORNADA).find(([, g]) => chapado(g.nome) === chapado(m[1]));
      const lista = par && m[2].split(',').map(x => par[1].opcoes.find(o => chapado(o) === chapado(x)));
      if (!par || lista.some(x => !x) || (!par[1].varios && lista.length > 1) || e[par[0]].length) { outra.push(linha); continue; }
      e[par[0]] = par[1].opcoes.filter(o => lista.includes(o));
    }
    e.outra = outra.join('\n'); return e;
  }
  const escreverJornada = e => juntar(...Object.entries(JORNADA).map(([k, g]) => (e[k] || []).length ? g.nome + ': ' + g.opcoes.filter(o => e[k].includes(o)).join(', ') + '.' : ''), e.confirmar ? CONFIRMAR : '', e.outra);

  // ---------- prioridades ----------
  const NIVEIS = Object.freeze(['Pleno', 'Sênior', 'Especialista', 'Arquitetura', 'Coordenação', 'Supervisão', 'Gerência']); // "Júnior" não entra: a nota ignora essa palavra
  const TECNICAS = Object.freeze(['Azure', 'AWS']);
  const AREAS_SEM_EFEITO = new Set(['Avaliação de IA e Busca', 'Outras']); // só palavras que a nota ignora
  const FRASE = new Set('nao nunca sem se quando exceto menos so somente apenas inclusive mesmo caso evitar evite aceito quero ate mais prefiro preferir'.split(' '));
  function pedacos(frase) { // "a, b/c e d" -> itens
    return frase.split(/[,/]|\s+e\s+/i).map(limpo).filter(Boolean);
  }
  function lerPrioridades(texto, conhecidos) {
    const nomes = new Map([...(conhecidos || []), ...NIVEIS, ...TECNICAS].map(x => [chapado(x), x])), itens = [], outra = [];
    for (const f of String(texto ?? '').match(/[^\n;.]+(?:\.(?!\s|$)[^\n;.]+)*[;.]?/g) || []) {
      const corpo = limpo(f).replace(/[;.]$/, '').replace(/^priorizar\s*:?\s*/i, ''), achados = [];
      if (!corpo) continue;
      const inteiro = nomes.get(chapado(corpo)); let ok = true;
      for (const p of inteiro ? [corpo] : pedacos(corpo)) {
        const w = palavras(p);
        if (nomes.has(chapado(p))) achados.push(nomes.get(chapado(p)));
        else if (w.length && w.every(x => nomes.has(x))) achados.push(...w.map(x => nomes.get(x)));
        else if (w.length && w.length <= 2 && !w.some(x => FRASE.has(x))) achados.push(p);
        else { ok = false; break; }
      }
      if (ok) itens.push(...achados); else outra.push(limpo(f));
    }
    return { itens: unicos(itens), outra: outra.join('\n') };
  }
  const itemLimpo = t => limpo(String(t ?? '').replace(/[,;\n/.:]+/g, ' ')).slice(0, 40);
  const escreverPrioridades = e => juntar((e.itens || []).length ? 'Priorizar ' + unicos(e.itens).join(', ') + '.' : '', e.outra);

  // ---------- restrições ----------
  const PULAR = Object.freeze([
    { k: 'estagio', nome: 'Pular vagas de estágio', itens: ['estágio', 'estagiário', 'estagiária'] },
    { k: 'aprendiz', nome: 'Pular vagas de aprendiz', itens: ['aprendiz'] },
    { k: 'banco', nome: 'Pular banco de talentos', itens: ['banco de talentos', 'banco de talento'] },
    { k: 'temporaria', nome: 'Pular vagas temporárias', itens: ['temporário', 'temporária'] }
  ]);
  // Já são regra fixa do sistema; o texto antigo que diz isso continua guardado como está.
  const FIXAS = /^(e )?(nunca |nao )?(duplicar( as)? candidaturas?|enviar( candidaturas?)? (com|sem) requisitos? (obrigatorios? )?(nao confirmados?|confirmados?)|(realizar|fazer|responder) testes?( seletivos?)?( (ou|e|nem) entrevistas?)?|entrevistas?)$/;
  function lerExclusoes(texto) {
    const e = { pular: [], palavras: [], fixas: '', outra: '' }, fixas = [], outra = []; let curtos = [];
    for (const linha of String(texto ?? '').split('\n').map(limpo).filter(Boolean)) {
      const partes = linha.split(/[,;]/).map(x => limpo(x).replace(/\.$/, '')).filter(Boolean);
      if (partes.every(x => FIXAS.test(chapado(x)))) { fixas.push(linha); continue; }
      const curto = x => { const w = palavras(x); return w.length > 0 && w.length <= 3 && !w.some(y => FRASE.has(y)); };
      if (partes.every(curto)) curtos.push(...partes); else outra.push(linha);
    }
    curtos = unicos(curtos);
    for (const g of PULAR) {
      const tem = x => curtos.some(c => chapado(c) === chapado(x));
      if (g.itens.every(tem)) { e.pular.push(g.k); curtos = curtos.filter(c => !g.itens.some(i => chapado(i) === chapado(c))); }
    }
    e.palavras = curtos; e.fixas = fixas.join('\n'); e.outra = outra.join('\n'); return e;
  }
  const escreverExclusoes = e => juntar(unicos([...PULAR.filter(g => (e.pular || []).includes(g.k)).flatMap(g => g.itens), ...(e.palavras || [])]).join(', '), e.outra, e.fixas);
  // Palavra nova de restrição: a nota só usa itens de 1 a 3 palavras com 3 letras ou mais.
  function palavraRuim(t) {
    const w = palavras(t);
    return !w.length || w.join(' ').length < 3 ? 'Escreva pelo menos 3 letras.' : w.length > 3 ? 'Use até 3 palavras. Para uma frase, use “Outra regra”.' : '';
  }

  /* ---------- gravação a cada toque ----------
     o.foto() copia o estado da tela; o.aplicar(foto) devolve a tela a um estado; o.falta(foto) diz o que ainda falta ('' = pode gravar);
     o.gravar(foto) grava; o.sinal(alvos, estado, texto, tentar) mostra: 'salvando' | 'salvo' | 'falta' | 'erro'.
     Toques seguidos viram uma gravação só. Se falhar, a tela volta ao último estado gravado; texto digitado nunca é apagado. */
  function gravador(o) {
    const espera = o.espera ?? 600, copia = x => JSON.parse(JSON.stringify(x));
    let base = copia(o.foto()), timer = null, corrente = null, alvos = new Set(), texto = false, incompleto = false, falhou = false, vez = 0;
    async function rodar() {
      clearTimeout(timer); timer = null;
      if (corrente) { await corrente; if (timer || !alvos.size || corrente) return corrente; }
      const foto = copia(o.foto()), meus = [...alvos], tinhaTexto = texto, minha = vez; alvos = new Set(); texto = false;
      if (!meus.length) return;
      corrente = (async () => {
        try {
          await o.gravar(foto); base = foto; falhou = false;
          if (vez !== minha && timer) { for (const x of meus) alvos.add(x); return; }
          o.sinal(meus, 'salvo', vez === minha ? 'Salvo' : '');
        } catch (e) {
          if (vez !== minha) { for (const x of meus) alvos.add(x); texto = texto || tinhaTexto; return; } // veio outro toque: ele grava tudo junto
          falhou = tinhaTexto; if (!tinhaTexto) o.aplicar(copia(base));
          o.sinal(meus, 'erro', o.motivo ? o.motivo(e) : 'Não deu para salvar.', () => { if (!tinhaTexto) o.aplicar(copia(foto)); toque(meus[meus.length - 1], { ja: true, texto: tinhaTexto }); });
        }
      })();
      await corrente; corrente = null;
      if (alvos.size && !timer && !incompleto) return rodar();
    }
    function toque(alvo, op = {}) {
      vez++; clearTimeout(timer); timer = null; if (alvo) alvos.add(alvo); if (op.texto) texto = true;
      const falta = o.falta ? o.falta(o.foto()) : '';
      incompleto = !!falta; if (falta) { o.sinal([alvo], 'falta', falta); return; }
      if (!op.quieto) o.sinal([...alvos], 'salvando', 'Salvando…');
      timer = setTimeout(rodar, op.ja ? 0 : op.espera ?? espera);
    }
    return {
      toque,
      agora: () => timer ? rodar() : corrente || Promise.resolve(),
      ativo: () => !!timer || !!corrente || falhou,
      falhou: () => falhou,
      incompleto: () => incompleto,
      desistir() { if (!incompleto) return false; incompleto = false; clearTimeout(timer); timer = null; alvos = new Set(); texto = false; vez++; o.aplicar(copia(base)); return true; },
      fixar() { base = copia(o.foto()); incompleto = falhou = false; alvos = new Set(); texto = false; }
    };
  }

  return Object.freeze({ chapado, lerLocal, escreverLocal, cidadeLimpa, JORNADA, CONFIRMAR, lerJornada, escreverJornada, NIVEIS, TECNICAS, AREAS_SEM_EFEITO, lerPrioridades, escreverPrioridades, itemLimpo, PULAR, lerExclusoes, escreverExclusoes, palavraRuim, gravador });
});
