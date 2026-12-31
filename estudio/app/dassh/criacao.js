/* DASSH Estúdio: tela "Estilo dos vídeos". Dois caminhos por canal: "Escolher para mim" (pacotes prontos, sugeridos pelo assunto) e
   "Personalizar" (estilo do vídeo, voz, legenda, ritmo e vídeos longos). O que se grava são só etiquetas: o agente já tem cada item.
   As opções vêm do Catálogo de mídia aprovado no Back-office e só aparecem quando o agente que grava os vídeos do cliente está pronto.
   verCriacao(tela, { nuvem, canais, escopo, toast }) — `nuvem` é peloPainel(api), com a entrada do próprio Estúdio, ou nuvem-dados.js
   para quem usa o Estúdio só pela nuvem. Salva sozinha, desfaz se der erro e muda só o que mudou. */
const ESC = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ESC[c]);
const TOCAR = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 2.5v11l9-5.5z"/></svg>', PARAR = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 3.5h9v9h-9z"/></svg>';
// `pontos` são os três lugares marcados na barra; o do meio é o recomendado
export const AJUSTES = [
  { id: "velocidade", nome: "Velocidade", limite: 20, passo: 1, ponto: 10, menos: "Calma", mais: "Viva", mostra: (v) => `${v > 0 ? "+" : "−"}${Math.abs(v)}%`, longe: ["Muito devagar: o vídeo pode cansar.", "Muito rápido: pode ficar difícil de entender."] },
  { id: "tom", nome: "Tom", limite: 6, passo: 1, ponto: 3, menos: "Grave", mais: "Agudo", mostra: (v) => `${v > 0 ? "+" : "−"}${Math.abs(v)}`, longe: ["Muito grave: a voz pode soar artificial.", "Muito agudo: a voz pode soar artificial."] },
  { id: "respiro", nome: "Pausa entre as frases", limite: 0.4, passo: 0.1, ponto: 0.2, menos: "Curta", mais: "Longa", mostra: (v) => `${v > 0 ? "+" : "−"}${Math.abs(v).toFixed(1).replace(".", ",")} s`, longe: ["Quase sem pausa: as frases podem se embolar.", "Pausa longa: quem assiste pode ir embora."] },
];
// tipo de vídeo → ponto recomendado (velocidade %, tom, pausa). Os mesmos números de fabrica/narracao.py (ESTILOS).
export const ESTILOS = [
  { id: "calma", nome: "Oração e meditação", sobre: "Devagar e grave, com pausas longas.", base: [-14, -3, 0.75] },
  { id: "historia", nome: "Histórias e ensino", sobre: "Ritmo de conversa, fácil de acompanhar.", base: [-9, -1, 0.5] },
  { id: "dicas", nome: "Dicas e notícias", sobre: "Direto ao ponto, um pouco mais rápido.", base: [6, 0, 0.5] },
  { id: "animada", nome: "Humor e entretenimento", sobre: "Rápido e alegre, com pausas curtas.", base: [8, 1, 0.45] },
];
const SECOES = [
  { tipo: "video", aba: "Estilo do vídeo", titulo: "Estilo do vídeo", texto: "Como os vídeos curtos são montados.", padrao: "Estilo atual do canal", sobre: "O que a DASSH escolheu para este canal." },
  { tipo: "voz", aba: "Voz", titulo: "Voz", texto: "Quem narra os vídeos deste canal.", padrao: "Voz atual do canal", sobre: "A que a DASSH escolheu para este canal." },
  { tipo: "legenda", aba: "Legenda", titulo: "Legenda", texto: "Como o texto aparece enquanto a voz fala.", padrao: "Legenda atual do canal", sobre: "Combina com o estilo de cada vídeo." },
  { tipo: "ritmo", aba: "Ritmo e duração", titulo: "", texto: "" },
  { tipo: "longo", aba: "Vídeos longos", titulo: "Estilo dos vídeos longos", texto: "Os vídeos deitados, de alguns minutos.", padrao: "Estilo atual do canal", sobre: "O que a DASSH escolheu para este canal." },
];
// valores fechados que a Fábrica conhece (roteirista.py: CURTOS e LONGOS; estilos.py: CORTES)
export const RITMOS = [
  { id: "duracao", em: "ritmo", titulo: "Duração dos vídeos curtos", texto: "Quem assiste costuma ficar menos de 20 segundos: curto rende mais.", recomendado: 20, ops: [[20, "20 a 30 segundos", "Uma ideia só, direto ao ponto."], [40, "30 a 45 segundos", "Dá para contar uma história."], [60, "45 a 60 segundos", "Explica com calma."]] },
  { id: "corte", em: "ritmo", titulo: "Troca de imagens", texto: "De quanto em quanto tempo a cena muda.", recomendado: "normal", ops: [["calmo", "Calma", "A cada 6 segundos."], ["normal", "Equilibrada", "A cada 4 segundos."], ["rapido", "Rápida", "A cada 2 ou 3 segundos."]] },
  { id: "longo_min", em: "longo", titulo: "Duração dos vídeos longos", texto: "", recomendado: 6, ops: [[4, "3 a 4 minutos", "Resumo rápido."], [6, "5 a 7 minutos", "O tema completo, sem enrolar."], [9, "8 a 10 minutos", "Para temas com bastante assunto."]] },
];
const AMOSTRA = { "leg-001": ["VOCÊ", "JÁ", "PENSOU"], "leg-002": ["PENSOU"], "leg-003": ["VOCÊ JÁ PENSOU NISSO"] };

/** A escolha nova a partir da atual. Funções puras: a tela e o teste usam as mesmas. */
export function escolher(escolhas, tipo, codigo) {
  const n = structuredClone(escolhas), aj = n.voz?.ajustes;
  delete n[tipo];
  if (codigo) n[tipo] = { codigo };
  if (tipo === "voz" && aj) n.voz = { ...n.voz, ajustes: aj };
  return n;
}
export function ajustar(escolhas, id, valor) {
  const n = structuredClone(escolhas), aj = { ...n.voz?.ajustes, [id]: valor };
  if (!valor) delete aj[id];
  n.voz = { ...n.voz, ajustes: aj };
  if (!Object.keys(aj).length) delete n.voz.ajustes;
  if (!Object.keys(n.voz).length) delete n.voz;
  return n;
}
export function comRitmo(escolhas, id, valor) {
  const n = structuredClone(escolhas), t = { ...n.ritmo, [id]: valor };
  if (!valor) delete t[id];
  n.ritmo = t; if (!Object.keys(t).length) delete n.ritmo;
  return n;
}
/** O pacote inteiro de uma vez. A voz que a pessoa já escolheu fica; só o jeito de falar muda. */
export function aplicarPacote(escolhas, pacote) {
  const n = structuredClone(pacote?.escolhas || {}), voz = escolhas.voz?.codigo;
  if (voz) n.voz = { codigo: voz, ...n.voz };
  return n;
}
const ordenar = (v) => (v && typeof v === "object" ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, ordenar(v[k])])) : v);
export const mesmaEscolha = (a, b) => JSON.stringify(ordenar(a)) === JSON.stringify(ordenar(b));
const limpo = (t) => String(t || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").split(/[^a-z0-9]+/).filter(Boolean);
/** O pacote que mais combina com o que a pessoa escreveu (ou null). Palavra curta precisa ser igual; a comprida pode ser só o começo. */
export function sugerir(texto, pacotes) {
  const ps = limpo(texto);
  const nota = (p) => ps.filter((w) => (p.palavras || []).some((k) => (k.length <= 4 ? w === k || w === k + "s" : w.startsWith(k)))).length;
  return pacotes.map((p) => [nota(p), p]).filter(([n]) => n).sort((a, b) => b[0] - a[0])[0]?.[1] || null;
}
/** Trocar o tipo de vídeo leva tudo ao ponto recomendado daquele tipo: ajustes antigos não fazem sentido no novo. */
export function porTipo(escolhas, estilo) {
  const n = structuredClone(escolhas); n.voz = { ...n.voz, ajustes: estilo ? { estilo } : {} };
  if (!estilo) delete n.voz.ajustes;
  if (!Object.keys(n.voz).length) delete n.voz;
  return n;
}
export const ritmoDaPrevia = (escolhas) => { const a = escolhas.voz?.ajustes || {}; return 1 + ((ESTILOS.find((e) => e.id === a.estilo)?.base[0] || 0) + (a.velocidade || 0)) / 100; };
export function situacao({ salvando, erro, dados }) {
  if (erro) return ["erro", erro];
  if (salvando) return ["salvando", "Salvando…"];
  if (!dados?.versao) return ["padrao", "Este canal usa o padrão da DASSH."];
  return dados.recebida ? ["pronto", "Valendo. Os próximos vídeos já saem assim."] : ["esperando", "Salvo. Chega ao agente que grava os vídeos em poucos minutos."];
}

/** Pelo computador do Estúdio (direto ou pelo canal cifrado do celular): a pessoa já entrou, não há segunda conta. */
export function peloPainel(api) {
  const rota = (a) => `/api/dassh/criacao/${encodeURIComponent(a.p_canal)}`;
  return { logado: async () => true, async chamar(f, a) {
    if (f === "criacao_amostra") return (await (await api(`${rota(a)}/amostra/${encodeURIComponent(a.p_codigo)}`, { bruto: true })).json()).b64;
    return f === "criacao_escolher" ? api(rota(a), { metodo: "PUT", corpo: { escolhas: a.p_escolhas, versao: a.p_versao } }) : api(rota(a));
  } };
}

export async function verCriacao(tela, { nuvem, canais = [], escopo = "todos", toast = () => {} }) {
  if (!document.querySelector("link[data-criacao]")) {
    const l = Object.assign(document.createElement("link"), { rel: "stylesheet", href: new URL("./criacao.css?v=3", import.meta.url).href }); l.dataset.criacao = "1";
    await new Promise((ok) => { l.onload = l.onerror = ok; document.head.append(l); });
  }
  const raiz = document.createElement("div");
  tela.replaceChildren(raiz);
  const vazio = (titulo, texto, acao = "") => { raiz.innerHTML = `<div class="painel pad" role="status"><h2 style="margin:0 0 6px;font-size:16px">${titulo}</h2><p class="mudo" style="margin:0 0 14px">${texto}</p>${acao}</div>`; };
  if (!canais.length) return vazio("Nenhum canal ainda", "Quando o seu primeiro canal estiver pronto, o estilo dos vídeos dele aparece aqui.");
  if (!(await nuvem.logado())) {
    vazio("Entre com a sua conta DASSH", "O estilo dos vídeos de cada canal fica guardado na sua conta.", '<button class="botao primario" data-entrar>Entrar com Google</button>');
    raiz.querySelector("[data-entrar]").onclick = () => nuvem.entrar("google");
    return;
  }
  let canal = canais.some((c) => c.id === escopo) ? escopo : canais[0].id;
  raiz.innerHTML = `<div class="cr-topo"><select class="entrada" aria-label="Canal" data-canal ${canais.length === 1 ? "hidden" : ""}>${canais.map((c) => `<option value="${esc(c.id)}" ${c.id === canal ? "selected" : ""}>${esc(c.nome)}</option>`).join("")}</select>
    <span class="cr-estado" role="status" data-e="padrao"><i></i><span></span></span></div><div data-corpo></div>`;
  const corpo = raiz.querySelector("[data-corpo]"), barra = raiz.querySelector(".cr-estado"), viva = () => raiz.isConnected;
  let vez = 0, dados = null, atual = {}, salvo = {}, relogio = 0, salvando = false, pendente = false, erro = "", modo = "", aba = "", busca = "";
  const som = new Audio(), sons = new Map(), filmes = new Map(); som.preservesPitch = true;
  let tocando = "";

  function estado() {
    const [e, t] = situacao({ salvando: salvando || pendente, erro, dados });
    if (barra.dataset.e !== e) barra.dataset.e = e;
    if (barra.lastElementChild.textContent !== t) barra.lastElementChild.textContent = t;
  }
  const osso = () => `<div class="esqueleto cr-osso-modo"></div><div class="cr-grade cr-filmes">${'<div class="esqueleto cr-osso-filme"></div>'.repeat(4)}</div>`;
  const itensDe = (chave) => dados.itens.filter((i) => (chave === "video" || chave === "longo" ? i.tipo === "video" && (i.para === "longo") === (chave === "longo") : i.tipo === chave));
  const pacotes = () => itensDe("pacote").filter((p) => Object.keys(p.escolhas || {}).length);
  const nomeDe = (cod) => dados.itens.find((i) => i.codigo === cod)?.nome;

  function amostraLegenda(cod) {
    const p = AMOSTRA[cod]; if (!p) return "";
    return `<span class="cr-amostra" aria-hidden="true"><span class="${cod === "leg-003" ? "" : "viva"}">${p.map((x, k) => `<span style="--n:${p.length};--k:${k}">${x}</span>`).join("")}</span></span>`;
  }
  const filme = (it, longo) => `<span class="cr-filme${longo ? " deitado" : ""}" ${it?.amostra ? `data-filme="${esc(it.codigo)}"` : ""} aria-hidden="true">${it ? "" : '<svg viewBox="0 0 24 24"><path d="M4 5h16v14H4zM4 9h16M8 5v4M12 5v4M16 5v4M10.5 11.8v4.4l3.8-2.2z"/></svg>'}</span>`;
  function cartao(s, it) {
    const cod = it?.codigo || "", comFilme = s.tipo === "video" || s.tipo === "longo";
    return `<label class="cr-op${comFilme ? " cr-tem-filme" : ""}"><input type="radio" name="cr-${s.tipo}" value="${esc(cod)}">${comFilme ? filme(it, s.tipo === "longo") : ""}<b>${esc(it?.nome || s.padrao)}</b>
      ${s.tipo === "voz" && it?.amostra ? `<button type="button" class="cr-som" data-som="${esc(cod)}" aria-pressed="false" aria-label="Ouvir ${esc(it.nome)}">${TOCAR}</button>` : ""}
      <small>${esc(it?.descricao || s.sobre)}</small>${it?.atribuicao ? `<small class="cr-credito">${esc(it.atribuicao)}</small>` : ""}${s.tipo === "legenda" ? amostraLegenda(cod) : ""}</label>`;
  }
  /** O que vem no pacote, em palavras: a pessoa sabe o que está levando antes de tocar. */
  function resumo(p) {
    const e = p.escolhas, r = e.ritmo || {}, d = (id) => RITMOS.find((x) => x.id === id).ops.find((o) => o[0] === r[id])?.[1];
    return [nomeDe(e.video?.codigo), e.legenda && `Legenda: ${nomeDe(e.legenda.codigo)?.toLowerCase()}`, d("duracao")].filter(Boolean);
  }
  function cartaoPacote(p) {
    const v = p && dados.itens.find((i) => i.codigo === p.escolhas.video?.codigo);
    return `<label class="cr-op cr-tem-filme" data-pacote="${esc(p?.codigo || "")}"><input type="radio" name="pacote" value="${esc(p?.codigo || "")}">${filme(v)}<b>${esc(p?.nome || "Padrão do canal")}</b><small>${esc(p?.descricao || "O que a DASSH escolheu para este canal.")}</small>
      ${p ? `<span class="cr-itens">${resumo(p).map((x) => `<span>${esc(x)}</span>`).join("")}</span>` : ""}<em class="cr-sugerido" hidden>Sugerido</em></label>`;
  }
  function prontos() {
    return `<section class="secao" data-modo="pronto"><div class="cr-assunto"><label for="cr-assunto">Do que é o seu canal?</label>
        <input class="entrada" id="cr-assunto" maxlength="80" autocomplete="off" placeholder="Ex.: receitas rápidas para o dia a dia" value="${esc(busca)}"><p class="cr-dica" data-achei role="status"></p></div>
      <div class="cr-grade cr-filmes" role="radiogroup" aria-label="Pacotes prontos">${cartaoPacote(null)}${pacotes().map(cartaoPacote).join("")}</div>
      <p class="mudo peq">O pacote define estilo, legenda, jeito de falar, ritmo e duração. A voz continua a que o canal usa. Dá para mudar qualquer parte em Personalizar.</p></section>`;
  }
  function opcoesRitmo(r) {
    return `<div class="secao-topo cr-ritmo"><h2>${r.titulo}</h2><p>${r.texto}</p></div><div class="cr-grade cr-quatro" role="radiogroup" aria-label="${r.titulo}">${[["", "Padrão do canal", "O que este canal já usa."], ...r.ops].map(([v, t, d]) =>
      `<label class="cr-op"><input type="radio" name="ritmo-${r.id}" value="${v}"><b>${t}</b><small>${d}</small>${v === r.recomendado ? '<em class="cr-sugerido">Recomendado</em>' : ""}</label>`).join("")}</div>`;
  }
  function ritmo() {
    return `<div class="secao-topo cr-ritmo"><h2>Jeito de falar</h2><p>Escolha o tipo de vídeo. A gente já deixa tudo no ponto recomendado.</p></div>
      <div class="cr-grade cr-tipos" role="radiogroup" aria-label="Tipo de vídeo">${[{ id: "", nome: "Padrão do canal", sobre: "O ritmo que este canal já usa." }, ...ESTILOS].map((e) => `<label class="cr-op"><input type="radio" name="tipo-video" value="${e.id}"><b>${e.nome}</b><small>${e.sobre}</small></label>`).join("")}</div>
      <div class="painel cr-ajustes">${AJUSTES.map((a) => `<div class="cr-ajuste"><label for="cr-${a.id}">${a.nome}<output data-o="${a.id}"></output></label>
        <input type="range" id="cr-${a.id}" data-a="${a.id}" min="${-a.limite}" max="${a.limite}" step="${a.passo}">
        <div class="cr-pontos">${[[-a.ponto, a.menos], [0, "Recomendado"], [a.ponto, a.mais]].map(([v, t]) => `<button type="button" data-ponto="${a.id}" data-v="${v}" aria-pressed="false">${t}</button>`).join("")}</div>
        <p class="cr-dica" data-dica="${a.id}" role="status"></p></div>`).join("")}</div>`;
  }
  function desenhar() {
    const fora = (dados.fora_do_ar || []).map((t) => SECOES.find((s) => s.tipo === t)?.titulo.toLowerCase()).filter(Boolean);
    const tem = SECOES.filter((s) => s.tipo === "voz" || s.tipo === "ritmo" || itensDe(s.tipo).length || (s.tipo === "longo")), ps = pacotes();
    if (!ps.length) modo = "meu"; else if (!modo) modo = !Object.keys(atual).length || ps.some((p) => mesmaEscolha(aplicarPacote(atual, p), atual)) ? "pronto" : "meu";
    if (!tem.some((s) => s.tipo === aba)) aba = tem[0].tipo;
    corpo.innerHTML = `${fora.length ? `<div class="cr-aviso" role="status">A opção de ${fora.join(" e ")} que este canal usava saiu do ar. Os vídeos continuam com uma parecida. Escolha outra quando quiser.</div>` : ""}
      <div class="${dados.pode ? "" : "cr-trava"}" ${dados.pode ? "" : "inert"}>
      ${ps.length ? `<div class="cr-modos" role="group" aria-label="Como escolher"><button type="button" data-ir="pronto"><b>Escolher para mim</b><small>Diga o assunto e leve tudo pronto.</small></button><button type="button" data-ir="meu"><b>Personalizar</b><small>Decida parte por parte.</small></button></div>${prontos()}` : ""}
      <div data-modo="meu"><div class="cr-abas" role="group" aria-label="Partes do vídeo">${tem.map((s) => `<button type="button" data-aba="${s.tipo}">${s.aba}</button>`).join("")}</div>
      ${tem.map((s) => {
        const itens = s.tipo === "ritmo" ? [] : itensDe(s.tipo), filmes = s.tipo === "video" || s.tipo === "longo";
        return `<section class="secao" data-parte="${s.tipo}">${s.titulo && (itens.length || s.tipo === "voz") ? `<div class="secao-topo"><h2>${s.titulo}</h2><p>${s.texto}</p></div>
          <div class="cr-grade${filmes ? " cr-filmes" : ""}${s.tipo === "longo" ? " cr-deitados" : ""}" role="radiogroup" aria-label="${s.titulo}">${cartao(s, null)}${itens.map((i) => cartao(s, i)).join("")}</div>` : ""}
          ${s.tipo === "voz" ? ritmo() : ""}${RITMOS.filter((r) => r.em === s.tipo).map(opcoesRitmo).join("")}</section>`;
      }).join("")}</div></div>${dados.pode ? "" : '<p class="mudo peq">O seu acesso permite ver, mas não mudar.</p>'}`;
    mostrar(); filmar(); achar();
    marcar();
  }
  function mostrar() {   // troca de caminho e de parte sem redesenhar
    for (const x of corpo.querySelectorAll("[data-modo]")) x.hidden = x.dataset.modo !== modo;
    for (const x of corpo.querySelectorAll("[data-parte]")) x.hidden = x.dataset.parte !== aba;
    for (const b of corpo.querySelectorAll("[data-ir]")) b.setAttribute("aria-pressed", String(b.dataset.ir === modo));
    for (const b of corpo.querySelectorAll("[data-aba]")) b.setAttribute("aria-pressed", String(b.dataset.aba === aba));
  }
  function achar() {   // sem texto, usa o nome do canal; não achou, diz e deixa a pessoa escolher
    const c = canais.find((x) => x.id === canal), ps = pacotes(), escrito = busca.trim(), p = sugerir(escrito || c?.nome, ps), aviso = corpo.querySelector("[data-achei]");
    for (const l of corpo.querySelectorAll("[data-pacote]")) l.querySelector(".cr-sugerido").hidden = !p || l.dataset.pacote !== p.codigo;
    if (!aviso) return;
    const t = p ? `Sugestão: ${p.nome}.` : escrito.length > 2 ? "Não reconheci o assunto. Escolha o pacote mais parecido." : ""; if (aviso.textContent !== t) aviso.textContent = t;
  }
  // prévias: baixam quando aparecem, uma vez só, e param fora da tela
  const quieto = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const olho = new IntersectionObserver((es) => { for (const e of es) { const v = e.target.querySelector("video"); if (!e.isIntersecting) v?.pause(); else if (v) { if (!quieto) v.play().catch(() => {}); } else passar(e.target); } }, { rootMargin: "120px" });
  function filmar() { olho.disconnect(); for (const x of corpo.querySelectorAll("[data-filme]")) olho.observe(x); }
  async function passar(x) {
    const cod = x.dataset.filme; if (x.dataset.indo) return; x.dataset.indo = "1";
    try {
      if (!filmes.has(cod)) filmes.set(cod, nuvem.chamar("criacao_amostra", { p_canal: canal, p_codigo: cod }).then((b) => URL.createObjectURL(new Blob([Uint8Array.from(atob(b), (c) => c.charCodeAt(0))], { type: "video/mp4" }))));
      const url = await filmes.get(cod); if (!x.isConnected) return;
      const v = Object.assign(document.createElement("video"), { muted: true, loop: true, playsInline: true, preload: "auto", src: url });
      v.onloadeddata = () => x.classList.add("pronto");
      x.replaceChildren(v); if (!quieto) v.play().catch(() => {}); else v.currentTime = 1;
    } catch { filmes.delete(cod); delete x.dataset.indo; }     // tenta de novo quando voltar a aparecer
  }
  function marcar() {   // só marca o que mudou: nada é redesenhado ao escolher
    for (const r of corpo.querySelectorAll('[name="pacote"]')) { const p = pacotes().find((x) => x.codigo === r.value), m = mesmaEscolha(aplicarPacote(atual, p), atual); if (r.checked !== m) r.checked = m; }
    for (const d of RITMOS) for (const r of corpo.querySelectorAll(`[name="ritmo-${d.id}"]`)) { const m = r.value === String(atual.ritmo?.[d.id] ?? ""); if (r.checked !== m) r.checked = m; }
    for (const s of SECOES) for (const r of corpo.querySelectorAll(`[name="cr-${s.tipo}"]`)) { const m = r.value === (atual[s.tipo]?.codigo || ""); if (r.checked !== m) r.checked = m; }
    const tipo = atual.voz?.ajustes?.estilo || "";
    for (const r of corpo.querySelectorAll('[name="tipo-video"]')) { const m = r.value === tipo; if (r.checked !== m) r.checked = m; }
    for (const a of AJUSTES) {
      const v = atual.voz?.ajustes?.[a.id] || 0, i = corpo.querySelector(`[data-a="${a.id}"]`), o = corpo.querySelector(`[data-o="${a.id}"]`), d = corpo.querySelector(`[data-dica="${a.id}"]`);
      if (!i) continue;
      if (+i.value !== v) i.value = v;
      const t = v ? a.mostra(v) : "Recomendado"; if (o.textContent !== t) o.textContent = t;
      i.setAttribute("aria-valuetext", t);
      for (const b of corpo.querySelectorAll(`[data-ponto="${a.id}"]`)) b.setAttribute("aria-pressed", String(+b.dataset.v === v));
      const aviso = Math.abs(v) > a.ponto + 1e-9 ? a.longe[v > 0 ? 1 : 0] : ""; if (d.textContent !== aviso) d.textContent = aviso;
    }
    som.playbackRate = ritmoDaPrevia(atual);
    estado();
  }

  async function abrir() {
    const g = ++vez; clearTimeout(relogio); parar(); dados = null; modo = ""; busca = ""; erro = ""; pendente = false;
    corpo.innerHTML = osso(); estado(); barra.lastElementChild.textContent = "Carregando…";
    try {
      const d = await nuvem.chamar("criacao_opcoes", { p_canal: canal });
      if (g !== vez || !viva()) return;
      dados = d; atual = structuredClone(d.escolhas); salvo = d.escolhas; desenhar(); acompanhar();
    } catch (e) {
      if (g !== vez || !viva()) return;
      erro = "Não deu para carregar."; estado();
      corpo.innerHTML = `<div class="painel pad" role="alert"><p style="margin:0 0 12px">${esc(e.status === 404 ? "Esta novidade ainda não foi ligada na sua conta." : e.message || "Sem conexão.")}</p><button class="botao" data-denovo>Tentar de novo</button></div>`;
      corpo.querySelector("[data-denovo]").onclick = abrir;
    }
  }
  function acompanhar() {   // até o agente confirmar; depois para de perguntar
    clearTimeout(relogio);
    if (!viva() || !dados?.versao || dados.recebida) return;
    const g = vez;
    relogio = setTimeout(async () => {
      if (document.visibilityState === "visible" && !salvando && !pendente) {
        try { const d = await nuvem.chamar("criacao_opcoes", { p_canal: canal }); if (g === vez && viva() && !salvando && !pendente) { if (d.recusa) { toast(d.recusa, "erro"); return abrir(); } if (mesmaEscolha(d.escolhas, salvo)) { dados.recebida = d.recebida; dados.versao = d.versao; estado(); } } } catch { /* tenta no próximo ciclo */ }
      }
      if (g === vez) acompanhar();
    }, 20000);
  }
  let espera = 0;
  function mudar(nova) {
    atual = nova; erro = ""; pendente = true; marcar();
    clearTimeout(espera); espera = setTimeout(salvar, 700);
  }
  async function salvar() {
    if (salvando) return;            // quem está salvando chama de novo no fim, com a escolha mais nova
    const g = vez, enviado = atual, noCanal = canal, versao = dados.versao;
    pendente = false; salvando = true; estado();
    try {
      const d = await nuvem.chamar("criacao_escolher", { p_canal: noCanal, p_escolhas: enviado, p_versao: versao });
      if (g === vez) { Object.assign(dados, { versao: d.versao, recebida: d.recebida, escolhas: d.escolhas }); salvo = d.escolhas; }
    } catch (e) {
      if (g === vez && viva()) {
        toast(e.message || "Não deu para salvar.", "erro");
        if (/mudou em outra tela/.test(e.message)) { salvando = false; return abrir(); }
        if (atual === enviado) { atual = structuredClone(salvo); erro = "Não foi salvo. A escolha anterior continua valendo."; }
      }
    }
    salvando = false;
    if (g !== vez || !viva()) return;
    marcar();
    if (atual !== enviado && JSON.stringify(atual) !== JSON.stringify(salvo)) { pendente = true; clearTimeout(espera); espera = setTimeout(salvar, 300); }
    acompanhar();
  }

  function parar() { som.pause(); const b = tocando && corpo.querySelector(`[data-som="${tocando}"]`); if (b) { b.setAttribute("aria-pressed", "false"); b.innerHTML = TOCAR; } tocando = ""; }
  som.onended = parar;
  async function ouvir(b) {
    const cod = b.dataset.som, era = tocando; parar();
    if (era === cod) return;
    b.setAttribute("aria-busy", "true");
    try {
      if (!sons.has(cod)) {
        const bin = atob(await nuvem.chamar("criacao_amostra", { p_canal: canal, p_codigo: cod }));
        sons.set(cod, URL.createObjectURL(new Blob([Uint8Array.from(bin, (c) => c.charCodeAt(0))], { type: "audio/mpeg" })));
      }
      if (!b.isConnected) return;
      som.src = sons.get(cod); som.playbackRate = ritmoDaPrevia(atual);
      await som.play(); tocando = cod; b.setAttribute("aria-pressed", "true"); b.innerHTML = PARAR;
    } catch { toast("Não deu para tocar esta amostra. Tente de novo.", "erro"); } finally { b.removeAttribute("aria-busy"); }
  }

  corpo.addEventListener("click", (e) => { const b = e.target.closest("[data-som]"); if (b) { e.preventDefault(); ouvir(b); return; } const t = e.target.closest("[data-ir],[data-aba]"); if (t) { if (t.dataset.ir) modo = t.dataset.ir; else aba = t.dataset.aba; mostrar(); return; } const p = e.target.closest("[data-ponto]"); if (p) mudar(ajustar(atual, p.dataset.ponto, +p.dataset.v)); });
  corpo.addEventListener("change", (e) => { if (e.target.name?.startsWith("cr-")) mudar(escolher(atual, e.target.name.slice(3), e.target.value)); else if (e.target.name === "tipo-video") mudar(porTipo(atual, e.target.value));
    else if (e.target.name === "pacote") mudar(aplicarPacote(atual, pacotes().find((p) => p.codigo === e.target.value)));
    else if (e.target.name?.startsWith("ritmo-")) mudar(comRitmo(atual, e.target.name.slice(6), +e.target.value || e.target.value)); });
  corpo.addEventListener("input", (e) => { if (e.target.id === "cr-assunto") { busca = e.target.value; achar(); return; } const a = e.target.dataset.a; if (a) mudar(ajustar(atual, a, Math.round(e.target.value * 10) / 10)); });
  raiz.querySelector("[data-canal]").onchange = async (e) => {
    const novo = e.target.value;
    if (pendente) { clearTimeout(espera); await salvar(); }      // não perde a última escolha ao trocar de canal
    canal = novo; abrir();
  };
  new MutationObserver((_, o) => { if (!viva()) { o.disconnect(); clearTimeout(relogio); som.pause(); if (pendente) { clearTimeout(espera); salvar(); } olho.disconnect(); for (const u of sons.values()) URL.revokeObjectURL(u); for (const f of filmes.values()) f.then((u) => URL.revokeObjectURL(u), () => {}); } }).observe(tela.ownerDocument.body, { childList: true, subtree: true });
  await abrir();
}
