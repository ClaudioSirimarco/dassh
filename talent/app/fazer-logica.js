/* DASSH Talent — aba Fazer, parte pura (sem tela e sem rede): limpa, agrupa e ordena as perguntas por VAGA.
   Testes: node talent/testes/fazer-logica.test.js */
(function (raiz, fabrica) {
  const api = fabrica();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else raiz.TalentFazer = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const Titulos = typeof module === 'object' && module.exports ? require('./titulos.js') : self.TalentTitulos;
  const semAcento = t => String(t ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const chapado = t => semAcento(t).replace(/[^a-z0-9+#]+/g, ' ').trim();
  const texto = v => (typeof v === 'string' ? v.trim() : '');
  const EMOJI = /[\p{Extended_Pictographic}\u{1F1E6}-\u{1F1FF}\u{1F3FB}-\u{1F3FF}\uFE0F\u200D]/gu;
  const nome = t => texto(t).replace(EMOJI, '').replace(/[<>]/g, '').replace(/\s+/g, ' ').trim();

  // ---------- texto da pergunta ----------
  // Tira a numeração ("7. ") e o prefixo que repete a empresa ("Empresa Analista, 3: "): a vaga já está no topo da tela.
  function limpar(t, empresa, vaga) {
    let s = texto(t).replace(/\s+/g, ' ');
    const numero = x => x.replace(/^\d{1,2}\s*[.)\-–]\s*(?=\D)/, '');
    s = numero(s).replace(/^[^?:]{2,70},\s*\d{1,2}\s*:\s*/, '');
    const m = s.match(/^([^?:]{2,60}):\s+(.+)$/);
    if (m) {
      const p = chapado(m[1].replace(/\([^)]*\)/g, '')), e = chapado(empresa), v = chapado(vaga);
      if (p && ((e && (e.includes(p) || p.includes(e))) || (v && v.includes(p)))) s = m[2];
    }
    s = numero(s).trim();
    return s ? s[0].toUpperCase() + s.slice(1) : '';
  }
  const normalizar = (t, empresa, vaga) => chapado(limpar(t, empresa, vaga));

  // O robô às vezes guarda a OPÇÃO no lugar da pergunta ("Sim", "R$ 2.000,00 - R$ 2.500,00").
  function soOpcao(t) {
    const s = semAcento(t).replace(/\s+/g, ' ').trim();
    if (!s) return true;
    if (/^(sim|nao|talvez|outro|outros|outra|nenhum|nenhuma|n\/a|prefiro nao (responder|informar)|nao se aplica)[.!]?$/.test(s)) return true;
    return !/[a-z]{3,}/.test(s.replace(/r\$|\b(a|ate|de|entre|e|mil|reais|acima|abaixo)\b/g, ' '));
  }
  // Aviso do robô sem o texto da pergunta ("Pergunta 6 de experiência técnica específica"): a pessoa não tem o que responder.
  const semTexto = t => /^(perguntas? \d+( (e|a) \d+)* (de|sobre)\b|\d+ perguntas\b|perguntas pessoais|etapa de questionario|perguntas da empresa$)/.test(chapado(t));
  const documento = q => /\b(cpf|rg|rne|cnh n|nome da mae|passaporte)\b/.test(chapado(q && q.texto));

  function opcoes(op) {
    let a = op; if (typeof a === 'string') { try { a = JSON.parse(a); } catch (_) { a = a.split(/[;\n]/); } }
    if (a && !Array.isArray(a) && typeof a === 'object') a = Object.entries(a).map(([valor, rotulo]) => ({ valor, rotulo }));
    const out = [], vistos = new Set();
    for (const x of Array.isArray(a) ? a : []) {
      const obj = typeof x === 'object' && x, v = obj ? (x.valor ?? x.value ?? x.id ?? x.rotulo ?? x.label) : x, r = obj ? (x.rotulo ?? x.label ?? x.texto ?? v) : x;
      const vs = String(v ?? '').trim(), rs = String(r ?? '').trim();
      if (vs && !vistos.has(vs)) { vistos.add(vs); out.push({ valor: vs, rotulo: rs || vs }); }
      if (out.length >= 40) break;
    }
    return out;
  }

  // ---------- ferramentas ----------
  const NIVEIS = Object.freeze([['nunca', 'Nunca usei'], ['estudei', 'Só estudei'], ['pratica', 'Uso na prática'], ['dominio', 'Domino']]);
  const NIVEL_OK = new Set(NIVEIS.map(n => n[0]));
  // [chave gravada, nome na tela, expressão sobre o texto sem acento]
  const CATALOGO = [
    ['terraform', 'Terraform'], ['ansible', 'Ansible'], ['docker', 'Docker'], ['kubernetes', 'Kubernetes', 'kubernetes|k8s|eks|aks'], ['openshift', 'OpenShift'],
    ['git', 'Git'], ['github actions', 'GitHub Actions'], ['gitlab', 'GitLab'], ['jenkins', 'Jenkins'], ['azure devops', 'Azure DevOps'], ['aws', 'AWS'], ['azure', 'Azure', 'azure(?! devops)'], ['gcp', 'Google Cloud (GCP)', 'gcp|google cloud'], ['oci', 'Oracle Cloud (OCI)', 'oci'],
    ['python', 'Python'], ['powershell', 'PowerShell'], ['shell script', 'Shell Script'], ['sql', 'SQL'], ['power bi', 'Power BI'],
    ['siem', 'SIEM'], ['edr', 'EDR/XDR', 'edr|xdr'], ['soar', 'SOAR'], ['ids ips', 'IDS/IPS', 'ids|ips'], ['firewall', 'Firewall', 'firewalls?'], ['splunk', 'Splunk'], ['sentinel', 'Microsoft Sentinel', 'sentinel'], ['qradar', 'QRadar'], ['wazuh', 'Wazuh'], ['crowdstrike', 'CrowdStrike'],
    ['threat hunting', 'Threat hunting'], ['cti', 'Inteligência de ameaças (CTI)', 'cti|threat intelligence|inteligencia de ameacas'], ['mitre attack', 'MITRE ATT&CK', 'mitre'], ['pentest', 'Pentest'],
    ['sast', 'SAST'], ['dast', 'DAST'], ['sca', 'SCA'], ['secret scanning', 'Secret Scanning'], ['owasp samm', 'OWASP SAMM', 'samm'],
    ['fortinet', 'Fortinet', 'fortinet|fortigate'], ['f5 big ip', 'F5 BIG-IP', 'f5|big ip'], ['sd wan', 'SD-WAN'], ['veeam', 'Veeam'], ['sailpoint', 'SailPoint'],
    ['defender for endpoint', 'Defender for Endpoint'], ['defender for office 365', 'Defender for Office 365'], ['exchange online protection', 'Exchange Online Protection'], ['dlp', 'DLP'], ['intune', 'Intune'], ['entra id', 'Entra ID', 'entra id|azure ad'], ['active directory', 'Active Directory'],
    ['oauth', 'OAuth 2.0'], ['oidc', 'OIDC'], ['saml', 'SAML 2.0'], ['jwt', 'JWT'], ['apis rest', 'APIs REST', 'apis? rest|rest apis?'],
    ['vmware', 'VMware'], ['hyper v', 'Hyper-V'], ['windows server', 'Windows Server'], ['linux', 'Linux'], ['jboss', 'JBoss'], ['urbancode', 'IBM UrbanCode / DevOps Deploy', 'urbancode'], ['control m', 'Control-M'], ['oracle fusion', 'Oracle Fusion Cloud'],
    ['grafana', 'Grafana'], ['prometheus', 'Prometheus'], ['zabbix', 'Zabbix'], ['datadog', 'Datadog'], ['sentry', 'Sentry'],
    ['cisco jabber', 'Cisco Jabber'], ['cisco ucs', 'Cisco UCS / CIMC', 'cisco ucs|cimc'], ['hpe synergy', 'HPE C7000 / Synergy', 'c7000|synergy'], ['hpe ilo', 'HPE iLO', 'ilo'], ['virtual connect', 'HPE Virtual Connect'], ['dell poweredge', 'Dell PowerEdge / iDRAC', 'poweredge|idrac'],
    ['dell isilon', 'Dell Isilon / PowerScale', 'isilon|powerscale'], ['huawei oceanstor', 'Huawei OceanStor / Dorado', 'oceanstor|dorado'], ['ibm flashsystem', 'IBM DS8000 / FlashSystem', 'ds8000|flashsystem'],
    ['ms project', 'MS Project', 'ms project|microsoft project'], ['genesys', 'Genesys Cloud', 'genesys'], ['servicenow', 'ServiceNow'], ['jira', 'Jira']
  ].map(([chave, rotulo, exp]) => ({ chave, rotulo, re: new RegExp('(?:^| )(?:' + (exp || chave) + ')(?= |$)') }));
  const canon = t => chapado(t);
  const POR_CHAVE = new Map(CATALOGO.map(f => [f.chave, f]));
  function ferramenta(t) {
    const c = canon(t); if (POR_CHAVE.has(c)) return POR_CHAVE.get(c);
    const f = CATALOGO.find(x => { const m = c.match(x.re); return m && m[0].trim() === c; });
    return f || { chave: c, rotulo: c.replace(/(^| )[a-z]/g, x => x.toUpperCase()) };
  }
  const citadas = t => { const c = chapado(t); return CATALOGO.map(f => [c.search(f.re), f]).filter(x => x[0] >= 0).sort((a, b) => a[0] - b[0]).map(x => x[1]); };
  const daSkill = q => { const m = /^ferramenta_(.+)$/.exec(String((q && q.pergunta_id) || '')); return m ? ferramenta(m[1]) : null; };
  // Só vira ficha o que a ficha responde por inteiro: "já trabalhou com X?". Descrição, projeto, tempo, nível próprio,
  // certificado ou disponibilidade continuam como pergunta, e só a pessoa responde.
  const PEDE_MAIS = /\b(projetos?|descrev\w*|detalh\w*|exemplos?|conte|explique|cite|quantos?|anos?|meses|tempo|periodo|casos?|metodologia|modulos?|nivel|certific\w*|curso|como|onde|quando|por que|qual (a )?sua experiencia|quais experiencias|(qual|quais) (ferramentas?|plataformas?|linguagens?|tecnologias?|frameworks?|solucoes)|em quais|presencial\w*|residir|producao|produtivo|disponibilidade|se sim|clt|pj)\b/;
  const FALA_DE_USO = /\b(trabalh\w+|administr\w+|configur\w+|us(ou|a|ei)|utiliz\w+|experiencia|conhec\w+|implement\w+|sustent\w+|oper(ou|a)|atuou|domina)\b/;
  const simNao = ops => ops.length === 2 && ops.some(o => /^sim\b/.test(chapado(o.valor))) && ops.some(o => /^nao\b/.test(chapado(o.valor)));
  function ferramentasDe(q) {
    const s = daSkill(q); if (s) return [s];
    const t = chapado(q && q.texto), ops = opcoes(q && q.opcoes);
    if (!t || PEDE_MAIS.test(t) || !FALA_DE_USO.test(t)) return [];
    if (ops.length && !simNao(ops)) return [];
    if (q.tipo === 'numero' || q.tipo === 'multipla') return [];
    return citadas(q.texto);
  }
  const nivelDe = (niveis, chave) => { const v = niveis && niveis[chave]; return NIVEL_OK.has(v) ? v : ''; };
  const itensGravados = respostas => {
    const r = (respostas || []).filter(x => x && !x.source_key && x.pergunta_id === 'experiencia_ferramentas').sort((a, b) => String(b.criado_em || '').localeCompare(String(a.criado_em || '')))[0], it = r && r.resposta && r.resposta.itens;
    return it && typeof it === 'object' && !Array.isArray(it) ? it : {};
  };
  // Só o que mudou: o banco soma aos itens que já existem (o Perfil grava no mesmo mapa). Se a ferramenta já está lá com
  // outra grafia ("power_bi"), usa a mesma chave para não duplicar.
  function itensParaGravar(atuais, novos) {
    const porCanon = new Map(Object.keys(atuais || {}).map(k => [ferramenta(k).chave, k])), out = {};
    for (const [k, v] of Object.entries(novos || {})) { const c = ferramenta(k).chave; if (NIVEL_OK.has(v) && c) out[porCanon.get(c) || c.slice(0, 60)] = v; }
    return out;
  }
  // Níveis conhecidos: registro único + respostas globais ferramenta_<nome>, da mais antiga para a mais nova.
  function lerNiveis(respostas) {
    const out = {};
    const l = (respostas || []).filter(r => r && !r.source_key && r.resposta && typeof r.resposta === 'object').slice().sort((a, b) => String(a.criado_em || '').localeCompare(String(b.criado_em || '')));
    for (const r of l) {
      if (r.pergunta_id === 'experiencia_ferramentas') { const it = r.resposta.itens; if (it && typeof it === 'object') for (const [k, v] of Object.entries(it)) if (NIVEL_OK.has(v)) out[ferramenta(k).chave] = v; }
      else if (/^fato:ferramenta:/.test(r.pergunta_id)) { const v = r.resposta.fato && r.resposta.fato.valor, k = ferramenta(r.pergunta_id.slice(16)).chave; if (NIVEL_OK.has(v)) out[k] = v; else delete out[k]; }
      else { const f = daSkill(r), v = chapado(r.resposta.valor); if (f && NIVEL_OK.has(v)) out[f.chave] = v; }
    }
    return out;
  }
  // Resposta que as fichas permitem dar. null = falta nível ou o Sim/Não ficaria ambíguo (a pessoa decide).
  function respostaPelasFichas(q, niveis) {
    const fs = ferramentasDe(q); if (!fs.length) return null;
    const ns = fs.map(f => nivelDe(niveis, f.chave)); if (ns.some(n => !n)) return null;
    if (daSkill(q)) return ns[0];
    const ops = opcoes(q.opcoes);
    if (ops.length) {
      const basta = /\bconhec\w+/.test(chapado(q.texto)) && !/\bexperiencia\b/.test(chapado(q.texto)) ? ['estudei', 'pratica', 'dominio'] : ['pratica', 'dominio'];
      const usa = ns.map(n => basta.includes(n)); if (usa.some(Boolean) && !usa.every(Boolean)) return null;
      return ops.find(o => (usa[0] ? /^sim\b/ : /^nao\b/).test(chapado(o.valor))).valor;
    }
    const frase = { nunca: 'nunca usei', estudei: 'só estudei, sem prática', pratica: 'uso na prática', dominio: 'domino' };
    return fs.map((f, i) => f.rotulo + ': ' + frase[ns[i]]).join('. ') + '.';
  }

  // ---------- vaga ----------
  const chaveQ = q => 'q:' + q.pergunta_id + '|' + ((q.contexto && q.contexto.source_key) || '');
  function indiceVagas(vagas) {
    const m = new Map();
    for (const v of vagas || []) { if (v.chave) m.set('c:' + semAcento(v.chave), v); for (const o of v.origens || []) m.set(o, v); }
    return sk => {
      if (!sk) return null; const d = m.get(sk) || m.get('radar:' + sk); if (d) return d;
      const p = /^([a-z]+):portal:(.+)$/i.exec(sk); return p ? m.get('c:v|' + p[1].toLowerCase() + '|' + p[2].toLowerCase()) || null : null;
    };
  }
  // Candidatura já começada na Gupy: não está no radar, então desistir tem função própria no banco (não passa pelo Match).
  const CANDIDATURA = /^gupy:candidatura:./i;
  const FILA_FECHADA = new Set(['enviada', 'cancelada', 'esgotada']);
  const GENERICA = /\b(nesta|desta|nossa|nosso|n[ao]|d[ao]|pel[ao]) (empresa|companhia|instituicao|organizacao)\b|\bgrupo$|\b(conosco|aqui)\b/;
  const PORTAIS = { gupy: 'Gupy', linkedin: 'LinkedIn', infojobs: 'InfoJobs', inhire: 'InHire', pandape: 'Pandapé', vagas: 'Vagas.com', catho: 'Catho', indeed: 'Indeed' };
  const portalNome = p => PORTAIS[semAcento(p)] || nome(p);

  /* Monta a tela inteira a partir das perguntas abertas.
     entrada: { perguntas, fila:[talent_fila_envio], vagas:[talent_vagas], radar:[{source_key,empresa,vaga,portal,link}], niveis }
     saída:   { vagas, gerais, ferramentas, semVaga, paradas, grupos, ocultas } */
  function montarPlano(e) {
    const fila = new Map((e.fila || []).map(f => [f.source_key, f])), radar = new Map((e.radar || []).map(r => [r.source_key, r]));
    const acha = indiceVagas(e.vagas), niveis = e.niveis || {}, ocultas = { encerradas: 0, opcao: 0 };
    const fechada = sk => { const f = fila.get(sk), v = acha(sk); return !!((f && FILA_FECHADA.has(f.estado)) || (v && (v.classe === 'enviada' || v.classe === 'descartada'))); };
    const dados = sk => {
      const f = fila.get(sk) || {}, r = radar.get(sk) || {}, v = acha(sk) || {}, c = ctxs.get(sk) || {};
      return { sk, empresa: Titulos.empresa(nome(c.empresa) || nome(r.empresa) || nome(v.empresa)), vaga: Titulos.titulo(nome(c.vaga) || nome(r.vaga) || nome(v.vaga)),
        portal: portalNome(c.portal || r.portal || f.portal || v.plataforma || v.portal), link: [r.link, v.link].find(l => /^https:\/\//i.test(l || '')) || '',
        aderencia: Number.isFinite(f.aderencia) ? f.aderencia : null, podeDesistir: radar.has(sk) || CANDIDATURA.test(sk) };
    };
    const ctxs = new Map(), quer = new Map(); // quer: pergunta_id global -> vagas que esperam por ela
    for (const f of e.fila || []) if (f.estado === 'pergunta_pendente') for (const p of f.perguntas || []) { if (!quer.has(p)) quer.set(p, []); quer.get(p).push(f.source_key); }
    const itens = [];
    for (const q of e.perguntas || []) {
      if (!q || !q.pergunta_id) continue;
      const c = q.contexto && typeof q.contexto === 'object' ? q.contexto : {}, sk = texto(c.source_key);
      if (sk && (nome(c.empresa) || nome(c.vaga)) && !ctxs.has(sk)) ctxs.set(sk, c);
      const geral = q.escopo === 'global' || q.escopo === 'perfil';
      if (q.pergunta_id === 'experiencia_ferramentas') continue;
      if (!geral && sk && fechada(sk)) { ocultas.encerradas++; continue; }
      if (q.legado) { itens.push({ q, id: chaveQ(q), geral: false, sk, sks: sk ? [sk] : [], titulo: limpar(q.texto, c.empresa, c.vaga), norm: chaveQ(q), ops: [], fs: [] }); continue; }
      if (soOpcao(q.texto) && !daSkill(q)) { ocultas.opcao++; continue; }
      const sks = geral ? [...new Set([...(quer.get(q.pergunta_id) || []), ...(sk && q.escopo === 'global' ? [sk] : [])])].filter(s => !fechada(s)) : sk ? [sk] : [];
      itens.push({ q, id: chaveQ(q), geral, sk, sks, titulo: limpar(q.texto, c.empresa, c.vaga), norm: normalizar(q.texto, c.empresa, c.vaga), ops: opcoes(q.opcoes), fs: semTexto(limpar(q.texto, c.empresa, c.vaga)) ? [] : ferramentasDe(q) });
    }
    // Ficha só quando ela resolve: Sim/Não com níveis misturados volta a ser pergunta comum.
    for (const it of itens) if (it.fs.length && !daSkill(it.q) && it.fs.every(f => nivelDe(niveis, f.chave)) && respostaPelasFichas(it.q, niveis) == null) it.fs = [];
    // A mesma pergunta em várias vagas aparece uma vez.
    const porNorm = new Map(), grupos = [];
    const opsK = it => it.ops.map(o => chapado(o.valor)).join('|');
    for (const it of itens.filter(i => !i.fs.length && !semTexto(i.titulo)).sort((a, b) => (b.geral - a.geral) || (b.ops.length - a.ops.length))) {
      const g = GENERICA.test(it.norm) && !it.geral ? it.norm + '@' + chapado(it.q.contexto && it.q.contexto.empresa || it.sk) : it.norm;
      const l = porNorm.get(g) || []; let alvo = l.find(x => x.opsK === opsK(it) || (!it.ops.length && x.ops.length && it.q.tipo === 'texto'));
      if (!alvo) { alvo = { id: 'g:' + it.id, titulo: it.titulo, tipo: it.q.tipo, ops: it.ops, opsK: opsK(it), escopo: it.q.escopo || 'vaga', itens: [], sks: [] }; l.push(alvo); porNorm.set(g, l); grupos.push(alvo); }
      alvo.itens.push(it); for (const s of it.sks) if (!alvo.sks.includes(s)) alvo.sks.push(s);
    }
    for (const g of grupos) { g.geral = g.itens.some(i => i.geral); g.documento = documento({ texto: g.titulo }); g.legado = g.itens[0].q.legado || null; g.ordem = Math.min(...g.itens.map(i => itens.indexOf(i))); }
    grupos.sort((a, b) => a.ordem - b.ordem); // a ordem do formulário
    const comFicha = itens.filter(i => i.fs.length), parados = itens.filter(i => !i.fs.length && semTexto(i.titulo));
    // Vagas esperando a pessoa
    const mapa = new Map(), por = sk => { if (!mapa.has(sk)) mapa.set(sk, { ...dados(sk), grupos: [], fichas: [] }); return mapa.get(sk); };
    for (const g of grupos) for (const s of g.sks) por(s).grupos.push(g);
    for (const it of comFicha) for (const s of it.sks) por(s).fichas.push(it);
    const vagas = [], semVaga = [];
    for (const v of mapa.values()) { v.faltam = v.grupos.length + (v.fichas.length ? 1 : 0); (v.empresa || v.vaga ? vagas : semVaga).push(v); }
    ordenarVagas(vagas);
    // Pergunta de vaga sem nenhuma referência
    const soltos = grupos.filter(g => !g.geral && !g.sks.length); if (soltos.length) semVaga.push({ sk: '', empresa: '', vaga: '', portal: '', link: '', aderencia: null, grupos: soltos, fichas: [], faltam: soltos.length });
    const paradas = [...new Set(parados.flatMap(i => i.sks))].filter(s => !mapa.has(s)).map(dados);
    const gerais = grupos.filter(g => g.geral || g.sks.length > 1).sort((a, b) => b.sks.length - a.sks.length);
    // Ferramentas: a mais pedida primeiro
    const uso = new Map(); for (const it of comFicha) for (const f of it.fs) { if (!uso.has(f.chave)) uso.set(f.chave, { ...f, vagas: new Set() }); for (const s of it.sks) uso.get(f.chave).vagas.add(s); }
    const fichas = [...uso.values()].map(f => ({ chave: f.chave, rotulo: f.rotulo, vagas: f.vagas.size, nivel: nivelDe(niveis, f.chave) })).sort((a, b) => (!!a.nivel - !!b.nivel) || b.vagas - a.vagas || a.rotulo.localeCompare(b.rotulo));
    return { vagas, gerais, semVaga, paradas, grupos, ocultas,
      ferramentas: { itens: comFicha, fichas, faltam: fichas.filter(f => !f.nivel).length, vagas: new Set(comFicha.flatMap(i => i.sks)).size } };
  }
  // Valor = aderência (60 quando não medida) menos 10 por pergunta além da primeira: libera antes o que dá mais resultado.
  const valor = v => (v.aderencia == null ? 60 : v.aderencia) - 10 * (Math.max(1, v.faltam) - 1);
  function ordenarVagas(l) { return l.sort((a, b) => valor(b) - valor(a) || a.faltam - b.faltam || a.empresa.localeCompare(b.empresa) || a.sk.localeCompare(b.sk)); }

  return Object.freeze({ limpar, normalizar, soOpcao, semTexto, documento, opcoes, NIVEIS, ferramenta, ferramentasDe, daSkill, itensGravados, itensParaGravar, lerNiveis, respostaPelasFichas,
    candidatura: sk => CANDIDATURA.test(sk || ''), indiceVagas, montarPlano, ordenarVagas, valor, chaveQ, nome, canon });
});
