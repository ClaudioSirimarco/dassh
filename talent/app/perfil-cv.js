/* DASSH Talent — gera o currículo em PDF no próprio aparelho, a partir do perfil (nada é enviado).
   A4, texto selecionável, fontes padrão do PDF (Helvetica) em WinAnsi: abre em qualquer leitor e é lido por sistemas de RH.
   Funções puras, testadas em Node. */
(function (raiz, fabrica) {
  const api = fabrica();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else raiz.TalentCvPdf = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const N = '278 278 355 556 556 889 667 191 333 333 389 584 278 333 278 278 556 556 556 556 556 556 556 556 556 556 278 278 584 584 584 556 1015 667 667 722 722 667 611 778 722 278 500 667 556 833 722 778 667 778 722 667 611 722 667 944 667 667 611 278 278 278 469 556 333 556 556 500 556 556 278 556 556 222 222 500 222 833 556 556 556 556 333 500 278 556 500 722 500 500 500 334 260 334 584'.split(' ').map(Number);
  const B = '278 333 474 556 556 889 722 238 333 333 389 584 278 333 278 278 556 556 556 556 556 556 556 556 556 556 333 333 584 584 584 611 975 722 722 722 722 667 611 778 722 278 556 722 611 833 722 778 667 778 722 667 611 722 667 944 667 667 611 333 278 333 584 556 333 556 611 556 611 556 333 611 611 278 278 556 278 889 611 611 611 611 389 556 333 611 556 778 556 556 500 389 280 389 584'.split(' ').map(Number);
  const ESPECIAIS = { '€': 0x80, '‚': 0x82, '„': 0x84, '…': 0x85, '‘': 0x91, '’': 0x92, '“': 0x93, '”': 0x94, '•': 0x95, '–': 0x96, '—': 0x97, '™': 0x99 };
  const LARG = { '…': 1000, '—': 1000, '–': 556, '•': 350, '·': 278, '‘': 222, '’': 222, '“': 333, '”': 333, '™': 1000, 'º': 365, 'ª': 370 };
  // Troca o que a fonte não tem: letra acentuada estranha vira a letra base; emoji e símbolos somem.
  function seguro(t) {
    let s = '';
    for (const c of String(t == null ? '' : t).normalize('NFC').replace(/[\u00a0\u2000-\u200a\u202f\t]/g, ' ').replace(/[\u2010\u2011\u2212]/g, '-').replace(/[●▪◦‣]/g, '•')) {
      const k = c.codePointAt(0);
      if ((k >= 32 && k < 127) || (k >= 161 && k <= 255) || ESPECIAIS[c]) { s += c; continue; }
      const b = c.normalize('NFD')[0]; if (/^[ -~]$/.test(b)) s += b;
    }
    return s;
  }
  function largura(t, tam, negrito) {
    const tab = negrito ? B : N; let w = 0;
    for (const c of t) { const k = c.normalize('NFD').charCodeAt(0); w += LARG[c] || (k >= 32 && k < 127 ? tab[k - 32] : 556); }
    return w * tam / 1000;
  }
  function quebrar(t, tam, negrito, max) {
    const linhas = []; let atual = '';
    for (let pal of seguro(t).split(/\s+/).filter(Boolean)) {
      while (largura(pal, tam, negrito) > max) { // palavra maior que a linha (endereço longo)
        let i = pal.length; while (i > 1 && largura(pal.slice(0, i), tam, negrito) > max) i--;
        if (atual) { linhas.push(atual); atual = ''; } linhas.push(pal.slice(0, i)); pal = pal.slice(i);
      }
      if (!pal) continue;
      const junto = atual ? atual + ' ' + pal : pal;
      if (largura(junto, tam, negrito) > max) { linhas.push(atual); atual = pal; } else atual = junto;
    }
    if (atual) linhas.push(atual); return linhas;
  }
  const lit = t => { let s = ''; for (const c of t) { const k = ESPECIAIS[c] || c.charCodeAt(0); s += k === 40 || k === 41 || k === 92 ? '\\' + String.fromCharCode(k) : k < 127 ? String.fromCharCode(k) : '\\' + k.toString(8).padStart(3, '0'); } return s; };
  const f2 = v => v.toFixed(2);

  // perfil: formato de TalentPerfilDados; op: { D, email, modalidades:[], ferramentas:[rótulo], hoje }
  function gerar(perfil, op) {
    const D = op.D, p = Object.assign(D.PERFIL_VAZIO(), perfil || {}), W = 595.28, H = 841.89, M = 48, LARGO = W - 2 * M, FUNDO = 54;
    const pags = []; let pg, y;
    const nova = () => { pg = { ops: [], links: [] }; pags.push(pg); y = H - M; };
    const cabe = h => { if (y - h < FUNDO) nova(); };
    const escreve = (t, x, tam, neg, cor) => pg.ops.push('BT /' + (neg ? 'F2' : 'F1') + ' ' + tam + ' Tf ' + (cor || '0.08 0.08 0.08') + ' rg ' + f2(x) + ' ' + f2(y) + ' Td (' + lit(t) + ') Tj ET');
    const par = (t, o) => {
      o = Object.assign({ tam: 10, x: M, alt: 14 }, o || {}); const max = W - M - o.x;
      for (const bruto of String(t || '').split('\n')) {
        if (!bruto.trim()) { y -= 6; continue; } // linha em branco = espaço entre parágrafos
        const mk = /^\s*[•●▪*-]\s+/.exec(bruto), rec = mk ? 11 : 0, ls = quebrar(mk ? bruto.slice(mk[0].length) : bruto, o.tam, o.neg, max - rec);
        ls.forEach((l, i) => { cabe(o.alt); y -= o.alt; if (mk && !i) escreve('•', o.x, o.tam); escreve(l, o.x + rec, o.tam, o.neg, o.cor); });
      }
    };
    const CINZA = '0.36 0.36 0.36';
    const secao = t => { cabe(64); y -= 27; escreve(seguro(t), M, 12.5, true); y -= 6; pg.ops.push('0.76 0.97 0.42 rg ' + f2(M) + ' ' + f2(y - 1) + ' 28 2.4 re f'); y -= 4; };
    // Título à esquerda e período à direita, sem encostar.
    const cabec = (t, dir) => {
      const d = seguro(dir || ''), wd = d ? largura(d, 9.5) + 14 : 0, ls = quebrar(t, 10.5, true, LARGO - wd);
      cabe(ls.length * 14 + 30); y -= 5; ls.forEach((l, i) => { y -= 14; escreve(l, M, 10.5, true); if (!i && d) escreve(d, W - M - largura(d, 9.5), 9.5, false, CINZA); });
    };
    nova();
    y -= 8; par(p.nome_exibicao || 'Currículo', { tam: 22, neg: true, alt: 24 }); if (p.titulo) { y -= 3; par(p.titulo, { tam: 11.5, alt: 15 }); }
    const mods = op.modalidades || [];
    const dados = [[p.cidade, p.uf].filter(Boolean).join(', '), mods.length ? mods.join(', ') : '', op.email || ''].filter(Boolean).join('  ·  ');
    y -= 3; if (dados) par(dados, { tam: 9.5, alt: 14, cor: CINZA });
    for (const k of ['linkedin_url', 'github_url', 'site_url']) if (/^https:\/\/[^\s()<>\\]+$/.test(p[k] || '')) { const t = p[k].replace(/^https:\/\/(www\.)?/, '').replace(/\/$/, ''); par(t, { tam: 9.5, alt: 14, cor: '0.30 0.46 0.08' }); pg.links.push([M, y - 3, M + Math.min(LARGO, largura(seguro(t), 9.5)), y + 9, encodeURI(decodeURI(p[k]))]); }
    if (p.resumo) { secao('Sobre'); par(p.resumo); }
    if (p.experiencias.length) {
      secao('Experiência');
      for (const [i, e] of p.experiencias.entries()) {
        cabec(e.cargo || 'Cargo', [D.periodoTexto(e), D.duracao(e, op.hoje)].filter(Boolean).join(' · ')); const junto = D.emParalelo(p.experiencias, i, op.hoje); par([e.empresa, e.local, junto.length ? 'em paralelo com ' + junto.join(', ') : ''].filter(Boolean).join(' · '), { cor: CINZA });
        if (e.descricao) { y -= 1; par(e.descricao); } if ((e.tecnologias || []).length) par(e.tecnologias.join(' · '), { tam: 9, alt: 13, cor: CINZA }); y -= 5;
      }
    }
    if (p.formacao.length) { secao('Formação'); for (const f of p.formacao) { cabec(f.curso || f.instituicao, [f.inicio, f.fim].filter(Boolean).join(' – ')); if (f.curso && f.instituicao) par(f.instituicao, { cor: CINZA }); } }
    if (p.certificacoes.length) { secao('Licenças e certificados'); for (const c of p.certificacoes) { cabec(c.nome, c.valida_ate ? (D.situacaoCert(c, op.hoje) === 'vencida' ? 'Vencida em ' : 'Válida até ') + D.dataCurta(c.valida_ate) : c.obtida_em ? D.dataCurta(c.obtida_em) : ''); const s = [c.emissor, c.codigo ? 'Código ' + c.codigo : ''].filter(Boolean).join(' · '); if (s) par(s, { cor: CINZA }); } }
    const jaTem = new Set(p.competencias.map(D.chaveFerramenta)), comp = p.competencias.concat((op.ferramentas || []).filter(f => !jaTem.has(D.chaveFerramenta(f))));
    if (comp.length) { secao('Competências e ferramentas'); par(comp.join(' · ')); }
    if (p.idiomas.length) { secao('Idiomas'); par(p.idiomas.map(i => i.idioma + (i.nivel ? ' (' + i.nivel.toLowerCase() + ')' : '')).join(' · ')); }
    if (pags.length > 1) pags.forEach((g, i) => { pg = g; y = 28; const t = seguro(p.nome_exibicao) + ' · ' + (i + 1) + '/' + pags.length; escreve(t, W - M - largura(t, 8.5), 8.5, false, CINZA); });

    const objs = ['<< /Type /Catalog /Pages 2 0 R /Lang (pt-BR) >>', '', '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>', '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>',
      '<< /Title (' + lit(seguro('Currículo ' + p.nome_exibicao)) + ') /Author (' + lit(seguro(p.nome_exibicao)) + ') /Creator (DASSH Talent) >>'], ids = [];
    for (const g of pags) {
      const s = g.ops.join('\n'), n = objs.length + 1; objs.push('<< /Length ' + s.length + ' >>\nstream\n' + s + '\nendstream');
      const an = g.links.map(l => '<< /Type /Annot /Subtype /Link /Border [0 0 0] /Rect [' + l.slice(0, 4).map(f2).join(' ') + '] /A << /S /URI /URI (' + lit(l[4]) + ') >> >>').join(' ');
      ids.push(n + 1); objs.push('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + W + ' ' + H + '] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ' + n + ' 0 R' + (an ? ' /Annots [' + an + ']' : '') + ' >>');
    }
    objs[1] = '<< /Type /Pages /Count ' + ids.length + ' /Kids [' + ids.map(i => i + ' 0 R').join(' ') + '] >>';
    let doc = '%PDF-1.4\n'; const pos = [];
    objs.forEach((o, i) => { pos.push(doc.length); doc += (i + 1) + ' 0 obj\n' + o + '\nendobj\n'; });
    const xref = doc.length; doc += 'xref\n0 ' + (objs.length + 1) + '\n0000000000 65535 f \n' + pos.map(x => String(x).padStart(10, '0') + ' 00000 n \n').join('') + 'trailer\n<< /Size ' + (objs.length + 1) + ' /Root 1 0 R /Info 5 0 R >>\nstartxref\n' + xref + '\n%%EOF\n';
    const out = new Uint8Array(doc.length); for (let i = 0; i < doc.length; i++) out[i] = doc.charCodeAt(i); return out; // tudo ASCII: posição = byte
  }
  const nomeArquivo = p => 'Curriculo-' + (String((p && p.nome_exibicao) || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'DASSH-Talent') + '.pdf';
  return Object.freeze({ gerar, nomeArquivo, quebrar, largura, seguro });
});
