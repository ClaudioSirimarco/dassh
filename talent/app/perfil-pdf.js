/* DASSH Talent — lê o texto de um PDF no próprio aparelho (o arquivo não sai do navegador).
   Cobre o que currículos e o "Salvar em PDF" do LinkedIn usam: fluxos FlateDecode, object streams,
   fontes com ToUnicode (Identity-H) e larguras /W e /Widths para separar palavras. PDF escaneado (imagem) não tem texto:
   nesse caso a tela pede para colar o texto. Funções puras, testadas em Node. */
(function (raiz, fabrica) {
  const api = fabrica();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else raiz.TalentPdf = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const latin1 = b => { let s = ''; for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000)); return s; };
  const bytesDe = s => { const b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i) & 255; return b; };
  const DELIM = /[\s\/\[\]<>(){}%]/;

  const LIMITE = 40 * 1024 * 1024;   // texto descomprimido por fluxo: acima disso é arquivo malformado
  // Mensagem para a pessoa. Qualquer outro erro vira um texto amigável em textoDoPdf.
  const aviso = m => Object.assign(Error(m), { amigavel: true });
  // ASCII85 (alguns geradores de currículo embrulham o Flate nele).
  function ascii85(s) {
    let out = ''; const g = []; s = s.replace(/\s+/g, '').replace(/^<~/, '').replace(/~>[\s\S]*$/, '');
    const solta = n => { let v = 0; for (let i = 0; i < 5; i++) v = v * 85 + (i < g.length ? g[i] : 84); for (let i = 0; i < n; i++) out += String.fromCharCode(Math.floor(v / Math.pow(256, 3 - i)) & 255); g.length = 0; };
    for (const c of s) { if (c === 'z' && !g.length) { out += '\0\0\0\0'; continue; } const v = c.charCodeAt(0) - 33; if (v < 0 || v > 84) continue; g.push(v); if (g.length === 5) solta(4); }
    if (g.length > 1) solta(g.length - 1); return out;
  }
  async function inflar(bytes) {
    if (typeof DecompressionStream === 'undefined') throw aviso('Este navegador não consegue abrir este PDF. Cole o texto abaixo.');
    for (const fmt of ['deflate', 'deflate-raw']) {
      const partes = []; let total = 0;
      try {
        const ds = new DecompressionStream(fmt), w = ds.writable.getWriter();
        w.write(bytes).catch(() => {}); w.close().catch(() => {});
        const r = ds.readable.getReader();
        for (;;) { const { done, value } = await r.read(); if (done) break; partes.push(value); total += value.length; if (total > LIMITE) { r.cancel().catch(() => {}); break; } }
      } catch (_) { if (!total) continue; }   // fluxo com lixo no fim: fica com o que já saiu
      const out = new Uint8Array(total); let o = 0; for (const p of partes) { out.set(p, o); o += p.length; }
      return out;
    }
    return null;
  }
  // Valor bruto de uma chave num dicionário: "<<…>>", "[…]", "12 0 R", "/Nome" ou número.
  function valor(dict, nome) {
    const re = new RegExp('/' + nome + '(?![A-Za-z0-9#_.-])\\s*', 'g'); const m = re.exec(dict || ''); if (!m) return null;
    let i = re.lastIndex; const s = dict;
    if (s.startsWith('<<', i)) { let d = 0, j = i; while (j < s.length) { if (s.startsWith('<<', j)) { d++; j += 2; } else if (s.startsWith('>>', j)) { d--; j += 2; if (!d) break; } else j++; } return s.slice(i, j); }
    if (s[i] === '[') { let d = 0, j = i; while (j < s.length) { if (s[j] === '[') d++; else if (s[j] === ']') { d--; if (!d) { j++; break; } } j++; } return s.slice(i, j); }
    const ref = /^(\d+)\s+(\d+)\s+R/.exec(s.slice(i, i + 30)); if (ref) return ref[0];
    let j = i + 1; while (j < s.length && !DELIM.test(s[j])) j++; return s.slice(i, j);
  }
  const refNum = v => { const m = /^(\d+)\s+\d+\s+R$/.exec(String(v || '').trim()); return m ? +m[1] : null; };

  async function abrir(bytes) {
    const s = latin1(bytes), objs = new Map();
    const re = /(\d+)\s+(\d+)\s+obj\b/g; let m;
    while ((m = re.exec(s))) {
      const ini = m.index + m[0].length, k = /\bstream\r?\n|\bstream\r|\bendobj\b/g; k.lastIndex = ini;
      const f = k.exec(s); if (!f) break;
      if (f[0].startsWith('endobj')) { objs.set(+m[1], { dict: s.slice(ini, f.index), dados: null }); re.lastIndex = f.index + 6; continue; }
      const dict = s.slice(ini, f.index), inicio = f.index + f[0].length;
      const len = /\/Length\s+(\d+)(?!\s+\d+\s+R)/.exec(dict);
      let fim = len ? inicio + +len[1] : -1;
      if (fim < 0 || s.slice(fim, fim + 12).trim().indexOf('endstream') !== 0) fim = s.indexOf('endstream', inicio);
      if (fim < 0) fim = s.length;
      objs.set(+m[1], { dict, dados: s.slice(inicio, fim) }); re.lastIndex = fim;
    }
    const fluxo = async o => {
      if (!o || o.dados == null) return '';
      if (o._txt != null) return o._txt;
      const filtro = valor(o.dict, 'Filter') || '';
      let t = '';
      if (!filtro) t = o.dados;
      else {
        const nomes = filtro.match(/\/\w+/g) || []; t = o.dados;
        for (const f of nomes) {
          if (f === '/FlateDecode' || f === '/Fl') { const b = await inflar(bytesDe(t)); t = b ? latin1(b) : ''; }
          else if (f === '/ASCII85Decode' || f === '/A85') t = ascii85(t);
          else { t = ''; break; }   // imagens e afins
        }
      }
      o._txt = t; return t;
    };
    // Objetos guardados dentro de object streams (PDF 1.5+).
    for (const o of [...objs.values()]) {
      if (!/\/Type\s*\/ObjStm/.test(o.dict)) continue;
      const t = await fluxo(o), n = +valor(o.dict, 'N'), first = +valor(o.dict, 'First'); if (!t || !n) continue;
      const nums = t.slice(0, first).trim().split(/\s+/).map(Number);
      for (let i = 0; i < n; i++) { const num = nums[2 * i], off = nums[2 * i + 1], prox = i + 1 < n ? nums[2 * i + 3] : t.length - first; if (!objs.has(num)) objs.set(num, { dict: t.slice(first + off, first + prox), dados: null }); }
    }
    const obter = v => { const r = refNum(v); return r == null ? null : objs.get(r) || null; };
    const dictDe = v => { if (v == null) return ''; const o = obter(v); return o ? o.dict : v; };
    return { s, objs, fluxo, obter, dictDe };
  }

  const utf16 = hex => { let out = ''; for (let i = 0; i + 3 < hex.length; i += 4) out += String.fromCharCode(parseInt(hex.substr(i, 4), 16)); return out; };
  function lerCMap(t) {
    const mapa = new Map(); let bytes = 1;
    const hexes = [];
    for (const bloco of t.matchAll(/beginbfchar([\s\S]*?)endbfchar/g)) for (const m of bloco[1].matchAll(/<([0-9a-fA-F]+)>\s*<([0-9a-fA-F]*)>/g)) { hexes.push(m[1]); mapa.set(parseInt(m[1], 16), utf16(m[2])); }
    for (const bloco of t.matchAll(/beginbfrange([\s\S]*?)endbfrange/g)) {
      for (const m of bloco[1].matchAll(/<([0-9a-fA-F]+)>\s*<([0-9a-fA-F]+)>\s*(<[0-9a-fA-F]*>|\[[^\]]*\])/g)) {
        hexes.push(m[1]); const a = parseInt(m[1], 16), b = parseInt(m[2], 16);
        if (m[3][0] === '[') { const lista = [...m[3].matchAll(/<([0-9a-fA-F]*)>/g)].map(x => utf16(x[1])); for (let c = a; c <= b && c - a < lista.length; c++) mapa.set(c, lista[c - a]); }
        else { const base = m[3].slice(1, -1); const ultimo = parseInt(base.slice(-4), 16); for (let c = a; c <= b && c - a < 65536; c++) mapa.set(c, utf16(base.slice(0, -4)) + String.fromCharCode(ultimo + c - a)); }
      }
    }
    const cs = /begincodespacerange\s*<([0-9a-fA-F]+)>/.exec(t);
    if (cs) bytes = cs[1].length / 2; else if (hexes.length) bytes = Math.max(...hexes.map(h => h.length)) / 2;
    return { mapa, bytes: bytes >= 2 ? 2 : 1 };
  }
  // WinAnsi para os códigos 128–159 (aspas, travessão…); o resto é Latin-1.
  const WIN = { 128: '€', 130: '‚', 132: '„', 133: '…', 145: '‘', 146: '’', 147: '“', 148: '”', 149: '•', 150: '–', 151: '—', 153: '™' };
  async function lerFonte(pdf, ref) {
    const d = pdf.dictDe(ref); const f = { mapa: null, bytes: 1, larg: new Map(), dw: 1000, tipo0: /\/Subtype\s*\/Type0/.test(d) };
    const tu = pdf.obter(valor(d, 'ToUnicode')); if (tu) { const c = lerCMap(await pdf.fluxo(tu)); f.mapa = c.mapa; f.bytes = c.bytes; }
    if (f.tipo0) {
      f.bytes = 2;
      const desc = valor(d, 'DescendantFonts'); const r = /(\d+\s+\d+\s+R)/.exec(desc || ''); const dd = r ? pdf.dictDe(r[1]) : (desc || '');
      const dw = valor(dd, 'DW'); if (dw && !isNaN(+dw)) f.dw = +dw;
      const w = pdf.dictDe(valor(dd, 'W')) || '';
      const tk = w.replace(/^\[|\]$/g, '').match(/\[[^\]]*\]|[-\d.]+/g) || [];
      for (let i = 0; i < tk.length;) {
        const c = +tk[i];
        if (tk[i + 1] && tk[i + 1][0] === '[') { tk[i + 1].slice(1, -1).trim().split(/\s+/).forEach((x, k) => f.larg.set(c + k, +x)); i += 2; }
        else { for (let k = c; k <= +tk[i + 1] && k - c < 65536; k++) f.larg.set(k, +tk[i + 2]); i += 3; }
      }
    } else {
      const fc = +(valor(d, 'FirstChar') || 0), ws = pdf.dictDe(valor(d, 'Widths')) || '';
      (ws.replace(/^\[|\]$/g, '').trim().split(/\s+/).filter(Boolean)).forEach((x, k) => f.larg.set(fc + k, +x));
      f.dw = 500;
    }
    return f;
  }
  function decodificar(f, str) {
    const out = []; let largura = 0;
    const passo = f ? f.bytes : 1;
    for (let i = 0; i + passo - 1 < str.length; i += passo) {
      const c = passo === 2 ? (str.charCodeAt(i) << 8) | str.charCodeAt(i + 1) : str.charCodeAt(i);
      let ch = f && f.mapa ? f.mapa.get(c) : undefined;
      if (ch === undefined) ch = f && f.tipo0 ? '' : (WIN[c] || String.fromCharCode(c));
      const w = f && f.larg.has(c) ? f.larg.get(c) : f ? f.dw : 500;
      out.push({ ch, w, espaco: passo === 1 && c === 32 });
      largura += w;
    }
    return out;
  }
  const mult = (a, b) => [a[0] * b[0] + a[1] * b[2], a[0] * b[1] + a[1] * b[3], a[2] * b[0] + a[3] * b[2], a[2] * b[1] + a[3] * b[3], a[4] * b[0] + a[5] * b[2] + b[4], a[4] * b[1] + a[5] * b[3] + b[5]];

  // Interpreta um fluxo de conteúdo e devolve as linhas de texto na ordem em que aparecem.
  function textoDoConteudo(s, fontes, saida) {
    let ctm = [1, 0, 0, 1, 0, 0]; const pilha = [];
    let tm = [1, 0, 0, 1, 0, 0], tlm = tm.slice(), fonte = null, tam = 10, tc = 0, tw = 0, th = 1, tl = 0;
    const ops = []; const arrays = [];
    const emitir = str => {
      const glifos = decodificar(fonte, str);
      let pedaco = '';
      if (glifos.length) saida.inicio(mult([tam * th, 0, 0, tam, 0, 0], mult(tm, ctm)), tam);
      for (const g of glifos) {
        pedaco += g.ch;
        const tx = (g.w / 1000 * tam + tc + (g.espaco ? tw : 0)) * th;
        tm = [tm[0], tm[1], tm[2], tm[3], tm[4] + tx * tm[0], tm[5] + tx * tm[1]];
      }
      if (glifos.length) saida.texto(pedaco, mult(tm, ctm), tam);
    };
    let i = 0; const n = s.length;
    while (i < n) {
      const c = s[i];
      if (c === ' ' || c === '\n' || c === '\r' || c === '\t' || c === '\f' || c === '\0') { i++; continue; }
      if (c === '%') { while (i < n && s[i] !== '\n' && s[i] !== '\r') i++; continue; }
      if (c === '(') {
        let d = 1, j = i + 1, out = '';
        while (j < n) {
          const ch = s[j];
          if (ch === '\\') {
            const nx = s[j + 1], esc = { n: '\n', r: '\r', t: '\t', b: '\b', f: '\f', '(': '(', ')': ')', '\\': '\\' };
            if (esc[nx] !== undefined) { out += esc[nx]; j += 2; }
            else if (/[0-7]/.test(nx)) { let k = j + 1, o = ''; while (k < j + 4 && /[0-7]/.test(s[k])) o += s[k++]; out += String.fromCharCode(parseInt(o, 8) & 255); j = k; }
            else if (nx === '\r') { j += s[j + 2] === '\n' ? 3 : 2; } else if (nx === '\n') j += 2; else { out += nx || ''; j += 2; }
            continue;
          }
          if (ch === '(') d++; else if (ch === ')') { d--; if (!d) { j++; break; } }
          out += ch; j++;
        }
        (arrays.length ? arrays[arrays.length - 1] : ops).push(out); i = j; continue;
      }
      if (c === '<' && s[i + 1] === '<') { let d = 0, j = i; while (j < n) { if (s.startsWith('<<', j)) { d++; j += 2; } else if (s.startsWith('>>', j)) { d--; j += 2; if (!d) break; } else j++; } ops.push(null); i = j; continue; }
      if (c === '<') { const j = s.indexOf('>', i); let h = s.slice(i + 1, j < 0 ? n : j).replace(/\s/g, ''); if (h.length % 2) h += '0'; let out = ''; for (let k = 0; k < h.length; k += 2) out += String.fromCharCode(parseInt(h.substr(k, 2), 16)); (arrays.length ? arrays[arrays.length - 1] : ops).push(out); i = j < 0 ? n : j + 1; continue; }
      if (c === '[') { arrays.push([]); i++; continue; }
      if (c === ']') { const a = arrays.pop() || []; (arrays.length ? arrays[arrays.length - 1] : ops).push(a); i++; continue; }
      if (c === '/') { let j = i + 1; while (j < n && !DELIM.test(s[j])) j++; (arrays.length ? arrays[arrays.length - 1] : ops).push({ nome: s.slice(i + 1, j) }); i = j; continue; }
      let j = i; while (j < n && !DELIM.test(s[j])) j++; if (j === i) { i++; continue; }
      const w = s.slice(i, j); i = j;
      if (/^[+-]?(\d+\.?\d*|\.\d+)$/.test(w)) { (arrays.length ? arrays[arrays.length - 1] : ops).push(parseFloat(w)); continue; }
      const a = ops.splice(0), num = k => +a[a.length - k] || 0;
      switch (w) {
        case 'q': pilha.push(ctm.slice()); break;
        case 'Q': ctm = pilha.pop() || [1, 0, 0, 1, 0, 0]; break;
        case 'cm': ctm = mult(a.slice(-6).map(Number), ctm); break;
        case 'BT': tm = [1, 0, 0, 1, 0, 0]; tlm = tm.slice(); break;
        case 'Tf': fonte = fontes.get((a[a.length - 2] || {}).nome) || null; tam = num(1); break;
        case 'Tc': tc = num(1); break; case 'Tw': tw = num(1); break; case 'Tz': th = num(1) / 100; break; case 'TL': tl = num(1); break;
        case 'Td': tlm = mult([1, 0, 0, 1, num(2), num(1)], tlm); tm = tlm.slice(); break;
        case 'TD': tl = -num(1); tlm = mult([1, 0, 0, 1, num(2), num(1)], tlm); tm = tlm.slice(); break;
        case 'Tm': tlm = a.slice(-6).map(Number); tm = tlm.slice(); break;
        case 'T*': tlm = mult([1, 0, 0, 1, 0, -tl], tlm); tm = tlm.slice(); break;
        case 'Tj': if (typeof a[a.length - 1] === 'string') emitir(a[a.length - 1]); break;
        case "'": tlm = mult([1, 0, 0, 1, 0, -tl], tlm); tm = tlm.slice(); if (typeof a[a.length - 1] === 'string') emitir(a[a.length - 1]); break;
        case '"': tw = num(3); tc = num(2); tlm = mult([1, 0, 0, 1, 0, -tl], tlm); tm = tlm.slice(); if (typeof a[a.length - 1] === 'string') emitir(a[a.length - 1]); break;
        case 'TJ': for (const x of (Array.isArray(a[a.length - 1]) ? a[a.length - 1] : [])) { if (typeof x === 'string') emitir(x); else if (typeof x === 'number') { const tx = -x / 1000 * tam * th; tm = [tm[0], tm[1], tm[2], tm[3], tm[4] + tx * tm[0], tm[5] + tx * tm[1]]; } } break;
        case 'BI': { const k = s.indexOf('EI', i); i = k < 0 ? n : k + 2; break; }
        default: break;
      }
    }
  }
  function montarLinhas() {
    const linhas = []; let atual = '', y = null, xFim = null, escala = 10;
    return {
      inicio(m, tam) {
        const esc = Math.hypot(m[2], m[3]) || tam || 10, nx = m[4], ny = m[5];
        if (y === null || Math.abs(ny - y) > esc * 0.5) { if (atual.trim()) linhas.push(atual.trim()); atual = ''; }
        else if (xFim !== null && nx - xFim > esc * 0.18 && !/\s$/.test(atual)) atual += ' ';
        else if (xFim !== null && nx < xFim - esc * 2) { if (atual.trim()) linhas.push(atual.trim()); atual = ''; }
        y = ny; escala = esc;
      },
      texto(t, m) { atual += t; xFim = m[4]; },
      fim() { if (atual.trim()) linhas.push(atual.trim()); atual = ''; y = null; xFim = null; return linhas; }
    };
  }
  async function lerPdf(bytes) {
    if (!bytes || bytes.length < 8 || latin1(bytes.subarray(0, 1024)).indexOf('%PDF-') < 0) throw aviso('Este arquivo não é um PDF. Se for Word, salve como PDF ou cole o texto abaixo.');
    const pdf = await abrir(bytes);
    if (/\/Encrypt\s/.test(pdf.s.slice(-4096)) || [...pdf.objs.values()].some(o => /\/Type\s*\/XRef/.test(o.dict) && /\/Encrypt\s/.test(o.dict))) throw aviso('Este PDF está protegido. Cole o texto abaixo.');
    // Páginas na ordem da árvore /Pages; se a árvore falhar, na ordem dos objetos.
    let paginas = [];
    const cat = [...pdf.objs.values()].find(o => /\/Type\s*\/Catalog/.test(o.dict));
    const visitar = (ref, herd, prof) => {
      const o = pdf.obter(ref); if (!o || prof > 20) return;
      const res = valor(o.dict, 'Resources') || herd;
      if (/\/Type\s*\/Pages/.test(o.dict)) { for (const r of (valor(o.dict, 'Kids') || '').matchAll(/(\d+\s+\d+\s+R)/g)) visitar(r[1], res, prof + 1); }
      else paginas.push({ o, res });
    };
    if (cat) visitar(valor(cat.dict, 'Pages'), null, 0);
    if (!paginas.length) paginas = [...pdf.objs.entries()].sort((a, b) => a[0] - b[0]).filter(([, o]) => /\/Type\s*\/Page(?!s)/.test(o.dict)).map(([, o]) => ({ o, res: valor(o.dict, 'Resources') }));
    const cacheFontes = new Map(), saidaTotal = [];
    for (const { o, res } of paginas.slice(0, 30)) {
      const fontes = new Map(), fd = pdf.dictDe(valor(pdf.dictDe(res), 'Font'));
      for (const m of (fd || '').matchAll(/\/([^\s\/\[\]<>()]+)\s+(\d+\s+\d+\s+R)/g)) {
        if (!cacheFontes.has(m[2])) cacheFontes.set(m[2], await lerFonte(pdf, m[2]));
        fontes.set(m[1], cacheFontes.get(m[2]));
      }
      const cont = valor(o.dict, 'Contents') || '';
      let txt = ''; for (const r of cont.matchAll(/(\d+\s+\d+\s+R)/g)) txt += '\n' + await pdf.fluxo(pdf.obter(r[1]));
      const saida = montarLinhas(); textoDoConteudo(txt, fontes, saida); saidaTotal.push(...saida.fim());
    }
    const texto = saidaTotal.join('\n').replace(/\u0000/g, '').replace(/ﬁ/g, 'fi').replace(/ﬂ/g, 'fl').replace(/\u00ad/g, '');
    if (texto.replace(/\s/g, '').length < 20) throw aviso('Não encontrei texto neste PDF (pode ser uma imagem escaneada). Cole o texto abaixo.');
    // Fonte sem tabela de caracteres vira sopa de símbolos: melhor pedir o texto do que preencher errado.
    const visiveis = texto.replace(/\s/g, ''), legiveis = (visiveis.match(/[\p{L}\p{N}.,;:@\/()+-]/gu) || []).length;
    if (legiveis / visiveis.length < 0.7) throw aviso('Este PDF usa letras que não consigo ler. Cole o texto abaixo.');
    return texto;
  }
  async function textoDoPdf(bytes) {
    try { return await lerPdf(bytes); }
    catch (e) { throw e && e.amigavel ? e : aviso('Não consegui ler este PDF. Cole o texto abaixo.'); }
  }
  return Object.freeze({ textoDoPdf, lerCMap, valor });
});
