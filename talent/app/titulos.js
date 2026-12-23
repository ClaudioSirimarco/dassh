/* DASSH Talent — cargo e empresa num padrão só, seja qual for o jeito que o anunciante escreveu.
   Só muda o que aparece na tela: o texto do anúncio fica em vaga_original / empresa_original e nada é gravado no banco.
   Regras: caixa única, sem emoji nem código interno, nível por extenso, cargo primeiro, até ~60 letras.
   Aviso de vaga afirmativa, exclusiva ou banco de talentos nunca é cortado. Funções puras (testadas em Node). */
(function (raiz, fabrica) {
  const api = fabrica();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else raiz.TalentTitulos = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const LIMITE = 60, CORTE = 70, LIMITE_EMPRESA = 42;
  const EMOJI = /[\p{Extended_Pictographic}\u{1F1E6}-\u{1F1FF}\u{1F3FB}-\u{1F3FF}\u200d\ufe0f\u20e3]/gu;
  const MIUDAS = new Set('de da do das dos di du e em para pra com a o ao aos à às as os na no nas nos por ou and of the for to in y con del'.split(' '));
  // Siglas e marcas com grafia própria; a chave é a forma em maiúsculas.
  const GRAFIA = new Map(('TI IT NOC SOC SRE AWS GCP SAP IAM PAM SIEM EDR XDR SASE WAF GRC MSS CIAM CSIRT DFIR VDI CCNP CCNA ITSM ITIL LGPD RACF ABAP CRM ERP BI IA AI ML DBA SQL VPN LAN WAN SDWAN PJ CLT RH UX UI QA TIC API MIS '
    + 'DevOps DevSecOps SecOps FinOps SysOps CloudOps MLOps DataOps AppSec PcD SaaS PaaS IaaS IoT PMO SAC VoIP NTT IBM SESI SENAI SENAC SESC USP UFRJ RNP RPA SDR BDR VIP VMware GitHub GitLab DataOps ServiceNow JavaScript PowerShell FTTH GPON CFTV EPI SST PABX').split(' ').map(s => [s.toUpperCase(), s]));
  const ACENTO = { TECNICO: 'técnico', TECNICA: 'técnica', TECNICOS: 'técnicos', SEGURANCA: 'segurança', INFORMACAO: 'informação', INFORMACOES: 'informações', OPERACAO: 'operação', OPERACOES: 'operações', GESTAO: 'gestão', ESTAGIARIO: 'estagiário',
    ESTAGIARIA: 'estagiária', ESTAGIO: 'estágio', NIVEL: 'nível', ESCRITURARIO: 'escriturário', SOLUCOES: 'soluções', SERVICO: 'serviço', SERVICOS: 'serviços', INTRODUCAO: 'introdução', INTELIGENCIA: 'inteligência', LIDER: 'líder', TELEFONICOS: 'telefônicos',
    ADMINISTRACAO: 'administração', AUTOMACAO: 'automação', IMPLANTACAO: 'implantação', MANUTENCAO: 'manutenção', PRODUCAO: 'produção', HIBRIDO: 'híbrido', HIBRIDA: 'híbrida', ESPEC: 'especialista', INFORMATICA: 'informática', PETROLEO: 'petróleo', DESCARTAVEIS: 'descartáveis' };
  const CARGO = /\b(analista|t[ée]cnic[oa]|t[ée]c\.|especialista|espec\b|coordenador|coordinador|supervisor|gerente|arquitet[oa]|engenheir[oa]|consultor|assistente|auxiliar|administrador|estagi[áa]ri[oa]|est[áa]gio|l[íi]der|desenvolvedor|diretor|encarregado|operador|professor|instalador|agente|ajudante|pessoa|tech lead|analyst|engineer|architect|manager|specialist|developer|lead)/i;
  const PT = /\b(analista|t[ée]cnic|especialista|coordenador|supervisor|gerente|arquitet[oa]|engenheir|consultor|assistente|auxiliar|administrador|desenvolvedor|l[íi]der|pessoa|suporte|segurança|redes|de|em)\b/i;
  const NIVEL = /^(j[úu]nior|jr\.?|pleno|pl\.?|s[êe]nior|sr\.?|trainee|staff)([\/ ](j[úu]nior|jr\.?|pleno|pl\.?|s[êe]nior|sr\.?))?$/i;
  const UF = 'AC|AL|AP|AM|BA|CE|DF|ES|GO|MA|MT|MS|MG|PA|PB|PR|PE|PI|RJ|RN|RS|RO|RR|SC|SP|SE|TO';
  const texto = v => (typeof v === 'string' ? v : v == null ? '' : String(v));
  const basico = v => texto(v).replace(EMOJI, ' ').replace(/[\u0000-\u001f\u00a0\s]+/g, ' ').trim();
  const cap = w => w.charAt(0).toLocaleUpperCase('pt-BR') + w.slice(1);
  /** Quase tudo em maiúsculas? */
  const gritado = s => { const l = s.match(/\p{L}/gu) || [], M = s.match(/\p{Lu}/gu) || []; return l.length > 3 && M.length / l.length > 0.7; };

  function caixa(s, op = {}) {
    const grito = gritado(s), pt = PT.test(s); let primeira = true;
    let r = s.replace(/[\p{L}\p{N}][\p{L}\p{N}'’]*/gu, (w, pos) => {
      const M = w.toLocaleUpperCase('pt-BR'), inicio = primeira; primeira = false;
      const antes = s.slice(0, pos), depois = s.slice(pos + w.length);
      if (/^\((?:a|o|as|os)\)/i.test(s.slice(pos - 1))) return w.toLowerCase();                 // Coordenador(a)
      if (/^[ao]$/i.test(w) && /\p{L}\/$/u.test(antes)) return w.toLowerCase();                  // Coordinador/a
      if (!inicio && MIUDAS.has(w.toLowerCase()) && !/[\/(]$/.test(antes) && !(w === 'A' && !grito)) return w.toLowerCase();
      if (!op.empresa) {
        if (/^(JR|SR|PL)$/.test(M) && !/^\/SQL/i.test(depois)) return pt || M === 'PL' ? { JR: 'Júnior', SR: 'Sênior', PL: 'Pleno' }[M] : { JR: 'Junior', SR: 'Senior' }[M];
        if (pt && (M === 'JUNIOR' || M === 'SENIOR')) return M === 'JUNIOR' ? 'Júnior' : 'Sênior';
        if (/^(II|III|IV|VI|VII|VIII|NII|NIII)$/.test(M) || w === 'I' || w === 'V') return M;
      }
      if (GRAFIA.has(M)) return GRAFIA.get(M);
      if (/\p{N}/u.test(w)) return /^\d+x\d+$/i.test(w) ? w.toLowerCase() : /^\p{Lu}?\d/u.test(w) || grito ? w : cap(w);
      if (ACENTO[M] && (pt || grito)) return cap(ACENTO[M]);
      if (/\p{Ll}\p{Lu}/u.test(w)) return w;                                                     // grafia de marca: iFood, HomeOffice
      if (w === M && w.length > 1) {
        if (!/[AEIOUÁÉÍÓÚÂÊÔÃÕY]/.test(M)) return w;                                             // MTZ, FBS
        if (!grito && w.length <= 4) return w;
        return cap(w.toLocaleLowerCase('pt-BR'));
      }
      return cap(w);
    });
    r = r.replace(new RegExp('([\\/(]\\s?|\\s[-–·]\\s?)(' + UF + ')(?=$|[\\s).,\\/])', 'gi'), (_, a, u) => a + u.toUpperCase());
    return r;
  }

  function encurtar(s, max) {
    if (s.length <= max) return s;
    const c = s.slice(0, max - 1), i = c.lastIndexOf(' ');
    return (i > max / 2 ? c.slice(0, i) : c).replace(/(?:[\s,;:\/&·(-]|\s(?:de|da|do|e|em|para|com))+$/i, '') + '…';
  }

  /** Cargo no padrão da casa. */
  function titulo(bruto) {
    let s = basico(bruto); if (!s) return '';
    const avisos = [], extras = [];
    s = s.replace(/^\[([^\]]*)\]\s*/, (_, x) => { if (!/\d/.test(x) && x.trim()) extras.push(x.trim()); return ''; })
      .replace(/^(?:\d{4}-\d{3}\s+|\d{4,}\s*[-–—]\s*)/, '')
      .replace(/\s*[-–—|]?\s*(?:\((?:vaga\s*)?\d{4,}[^)]*\)|\[[\w-]*\d[\w-]*\])\s*$/i, '')
      .replace(/\s*[-–—|]\s*(?:req|rha)?\d{4,}\s*$/i, '').replace(/\s*\((?:c[óo]pia|\d{1,2})\)\s*$/i, '')
      .replace(/\bT\.\s?I\b\.?/gi, 'TI').replace(/\b(home)\s?(office)\b/gi, 'Home Office').replace(/\b(jr|sr|pl)\./gi, '$1').replace(/\bt[ée]c\.\s/gi, 'Técnico ')
      .replace(/\s+l\s+(?=[\p{Lu}(])/gu, ' | ').replace(/\s+/g, ' ').trim();
    // Partes: "(…)" e o que vem depois de travessão ou barra vertical. Hífen colado em palavra (E-mail, SD-WAN) não separa.
    let partes = [];
    for (const p of s.split(/(\([^()]{2,}\))|\s*[|•·]\s*|\s+[-–—]+\s*|\s*[-–—]+\s+|\s*—\s*/)) { const t = (p || '').trim().replace(/^[\s,;:.-]+|[\s,;:.-]+$/g, ''); if (t && /[\p{L}\p{N}]/u.test(t)) partes.push(t); }
    partes = partes.filter((p, i) => {
      const n = p.replace(/[()]/g, '');
      if (/acess[íi]vel tamb[ée]m/i.test(n)) return false;
      if (/\b(afirmativa|exclusiv[ao])\b/i.test(n) || /^(vaga\s+)?(para\s+)?(pcds?|pessoas? com defici[êe]ncia)$/i.test(n)) {
        const pcd = /pcd|defici[êe]ncia/i.test(n);
        avisos.push(/exclusiv/i.test(n) ? (pcd ? 'Exclusiva PcD' : cap(n)) : pcd ? 'Afirmativa PcD' : /mulher/i.test(n) ? 'Afirmativa para mulheres' : /negr/i.test(n) ? 'Afirmativa para pessoas negras' : 'Vaga afirmativa');
        return false;
      }
      if (/^banco (de )?talentos$/i.test(n) && partes.length > 1) { avisos.push('Banco de Talentos'); return false; }
      return true;
    });
    if (!partes.length) return avisos.length ? avisos.join(' · ') : caixa(s);
    // "OUTSOURCING | ANALISTA…": o cargo vem primeiro.
    if (partes.length > 1 && !CARGO.test(partes[0])) { const i = partes.findIndex(p => p[0] !== '(' && CARGO.test(p)); if (i > 0) partes.unshift(partes.splice(i, 1)[0]); }
    const grito = gritado(s), inteiro = p => (grito && !gritado(p) ? p.toLocaleUpperCase('pt-BR') : p);
    let r = '';
    const cabe = (x, forca) => { if (!r || forca || (r + x).length <= LIMITE) { r += x; return true; } return false; };
    partes.forEach((p, i) => {
      const contexto = PT.test(s) && !PT.test(p);
      // O nível sozinho ("- Pleno") precisa saber que o título é em português.
      const t = contexto ? caixa('de ' + inteiro(p)).slice(3).replace(/^\p{L}/u, l => l.toLocaleUpperCase('pt-BR')) : caixa(inteiro(p));
      if (!i) cabe(t, true); else if (NIVEL.test(p)) { if (!r.toLowerCase().includes(t.toLowerCase())) cabe(' ' + t, true); } else cabe(p[0] === '(' ? ' ' + t : ' · ' + t);
    });
    for (const x of extras) if (CARGO.test(r)) cabe(' · ' + caixa(x)); else r = caixa(x) + ' · ' + r;
    r = encurtar(r, CORTE);
    for (const a of new Set(avisos)) if (!r.includes(a)) r += ' · ' + a;
    return r;
  }

  /** Nome da empresa: sem razão social, arroba ou slogan no lugar do nome. */
  function empresa(bruto) {
    let s = basico(bruto); if (!s) return '';
    const url = s.match(/linkedin\.com\/company\/([\w-]+)/i); if (url) s = url[1].replace(/-/g, ' ');
    s = s.replace(/^[@#]+/, '').replace(/-oficial$/i, '');
    if (s.length > LIMITE_EMPRESA) { const v = s.match(/\b(?:[Vv]em|[Vv]enha)\s+(?:trabalhar\s+)?(?:para|pra|na|no|ser)\s+(?:[ao]\s+)?(\p{Lu}[\p{L}\p{N}&.' -]{1,38}?)\s*[!.]*$/u); if (v) s = v[1]; }
    s = s.replace(/[\s,.-]+(?:ltda|eireli|epp|s\.?\/?a)\.?$/i, m => (/s\.?\/?a\.?$/i.test(m) && !/[.\/]/.test(m) ? m : '')).replace(/[\s,.!-]+$/, '') || s;
    if (gritado(s)) {
      const p = s.split(' ');
      s = p.length === 1 && s.length <= 4 ? s : caixa(s, { empresa: true });
    } else if (s === s.toLowerCase()) s = caixa(s, { empresa: true });
    return encurtar(s, LIMITE_EMPRESA);
  }

  const memoria = new Map();
  const guardado = (k, f, v) => { const c = k + v; let r = memoria.get(c); if (r === undefined) { try { r = f(v) || v; } catch (_) { r = v; } if (memoria.size > 6000) memoria.clear(); memoria.set(c, r); } return r; };
  /** Padroniza as linhas que chegam do servidor (lista ou uma só) e guarda o texto do anúncio ao lado. */
  function linhas(d) {
    for (const r of Array.isArray(d) ? d : [d]) {
      if (!r || typeof r !== 'object' || typeof r.vaga !== 'string' || r.vaga_original !== undefined) continue;
      const t = guardado('v:', titulo, r.vaga); if (t !== r.vaga) { r.vaga_original = r.vaga; r.vaga = t; }
      if (typeof r.empresa === 'string') { const e = guardado('e:', empresa, r.empresa); if (e !== r.empresa) { r.empresa_original = r.empresa; r.empresa = e; } }
    }
    return d;
  }
  return Object.freeze({ titulo, empresa, linhas });
});
