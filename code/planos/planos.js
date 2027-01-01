// Página de planos do DASSH Code. Planos em config.js; na venda, preço e cobrança vêm do servidor. Nenhum valor desta página define o que é cobrado.
(() => {
  "use strict";
  if (window.top !== window.self) { document.documentElement.hidden = true; return; } // dentro de outra página: não aparece, para ninguém induzir cliques
  const C = window.DASSH_PLANOS, $ = (s) => document.querySelector(s), NS = "http://www.w3.org/2000/svg";
  const el = (t, txt, cls) => { const e = document.createElement(t); if (txt != null) e.textContent = txt; if (cls) e.className = cls; return e; };
  const icone = (d) => { const s = document.createElementNS(NS, "svg"), p = document.createElementNS(NS, "path"); s.setAttribute("class", "ic"); s.setAttribute("viewBox", "0 0 24 24"); s.setAttribute("aria-hidden", "true"); p.setAttribute("d", d); s.append(p); return s; };
  const reais = (c) => (c / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
  const PERIODO = { mensal: "por mês", trimestral: "a cada 3 meses", semestral: "a cada 6 meses", anual: "por ano" };
  const ocupado = (b, sim, texto) => { b.disabled = sim; b.replaceChildren(...(sim ? [el("span", null, "pulso")] : []), texto); };

  async function funcao(nome, corpo, token) {
    let r;
    try {
      r = await fetch(C.nuvem + "/functions/v1/" + nome, { method: "POST", credentials: "omit", signal: AbortSignal.timeout(20000),
        headers: { "Content-Type": "application/json", apikey: C.chavePublica, ...(token ? { Authorization: "Bearer " + token } : {}) }, body: JSON.stringify(corpo) });
    } catch (_) { return { ok: false, motivo: "rede" }; }
    const d = await r.json().catch(() => null);
    return d && typeof d.ok === "boolean" ? d : { ok: false, motivo: "servidor" };
  }

  // ---- planos
  const vendas = { ligada: C.vendas.ligada === true, planos: null };   // planos: nulo = lendo
  function cartao(p) {
    const c = el("article", null, "plano" + (p.destaque ? " destaque" : "")), h = el("h3"), pr = el("div", null, "preco"), ul = el("ul"), a = el("div", null, "acoes");
    h.append(icone(p.icone), p.nome); for (const i of p.inclui) ul.append(el("li", i));
    const ofertas = (p.ofertas || []).map((k) => (vendas.planos || []).find((x) => x.codigo === k)).filter(Boolean);
    let escolhida = ofertas[0]?.codigo;
    if (!p.ofertas) pr.append(...(p.prefixo ? [el("small", p.prefixo)] : []), el("b", p.preco), ...(p.detalhe ? [el("small", p.detalhe)] : []));
    else if (vendas.ligada && !vendas.planos) pr.append(el("span", null, "osso"));
    else if (!vendas.ligada && p.previsto) for (const o of p.previsto) {
      const l = el("div", null, "oferta anunciada"); l.append(el("b", reais(o.centavos)), el("small", PERIODO[o.periodo] + (o.nota ? " · " + o.nota : ""))); pr.append(l);
    }
    else if (!ofertas.length) pr.append(el("b", "Preço em definição"), el("small", "Será mostrado aqui antes de qualquer venda"));
    else if (ofertas.length === 1) pr.append(el("b", reais(ofertas[0].preco_centavos)), el("small", PERIODO[ofertas[0].periodicidade]));
    else for (const o of ofertas) {
      const l = el("label", null, "oferta"), i = el("input"), t = el("span"); i.type = "radio"; i.name = "oferta-" + p.id; i.checked = o.codigo === escolhida; i.onchange = () => escolhida = o.codigo;
      t.append(i, el("b", reais(o.preco_centavos))); l.append(t, el("small", PERIODO[o.periodicidade])); pr.append(l);
    }
    if (ofertas.length) { const b = el("button", "Assinar", "btn prim"); b.type = "button"; b.onclick = () => assinar(ofertas.find((o) => o.codigo === escolhida)); a.append(b); }
    if (C.teste.aberto && (p.ofertas || p.contato)) { const t = el("a", "Pedir para testar", "btn" + (p.destaque && !ofertas.length ? " prim" : "")); t.href = "#teste"; a.append(t); }
    if (p.contato) { const f = el("a", "Falar com a DASSH", "btn"); f.href = p.contato; a.append(f); }
    if (!a.children.length) { const f = el("a", "Abrir o app", "btn" + (p.destaque ? " prim" : "")); f.href = "/code/app/"; a.append(f); }
    c.append(h, el("p", p.para, "para"), pr, ul); if (p.nota) c.append(el("p", p.nota, "nota")); c.append(a);
    return c;
  }
  function desenhar() {
    $("#lista").replaceChildren(...C.planos.map(cartao));
    const aberta = vendas.ligada && vendas.planos?.length > 0;
    $("#situacao").hidden = aberta || (vendas.ligada && !vendas.planos); $("#ja-assina").hidden = !aberta;
  }
  async function lerVendas() {
    const r = await funcao("code-assinar", { acao: "situacao" });
    vendas.planos = r.ok && r.disponivel && Array.isArray(r.planos) ? r.planos.filter((x) => Number.isInteger(x.preco_centavos) && x.preco_centavos > 0 && Object.hasOwn(PERIODO, x.periodicidade)) : [];
    if (!r.ok) $("#situacao div").replaceChildren(el("b", "Não foi possível ler os preços agora."), " Recarregue a página para tentar de novo. O pedido de teste continua funcionando.");
    else if (r.teste && vendas.planos.length) { $("#situacao div").replaceChildren(el("b", "Ambiente de teste."), " Nenhum pagamento desta página é real."); desenhar(); $("#situacao").hidden = false; return; }
    desenhar();
  }

  // ---- pedido de teste
  const f = $("#pedido"), CAMPO = { nome: "Escreva seu nome.", email: "Confira o e-mail.", empresa: "O nome da empresa tem até 100 letras.", motivo: "Conte em pelo menos 10 letras." };
  const ERRO = { limite: "Recebemos muitos pedidos deste endereço. Tente de novo mais tarde.", rede: "Sem conexão com o servidor. Confira a internet e envie de novo.", outro: "O pedido não foi enviado agora. Tente de novo em alguns minutos." };
  const valido = { nome: (v) => v.length >= 2, email: (v) => /^[^@\s<>"',;]+@[^@\s<>"',;]+\.[^@\s<>"',;.]{2,}$/.test(v), empresa: (v) => v.length <= 100, motivo: (v) => v.length >= 10 };
  const marcarCampo = (k, erro) => { f.elements[k].setAttribute("aria-invalid", String(!!erro)); $("#e-" + k).textContent = erro || ""; };
  for (const k of Object.keys(CAMPO)) f.elements[k].addEventListener("input", () => { if (f.elements[k].getAttribute("aria-invalid") === "true" && valido[k](f.elements[k].value.trim())) marcarCampo(k); });
  function falha(texto) {
    const b = $("#falha"); b.hidden = !texto; if (!texto) return;
    const a = el("a", "suporte@dassh.com.br"); a.href = "mailto:suporte@dassh.com.br?subject=Teste%20do%20DASSH%20Code"; b.replaceChildren(texto + " Se preferir, escreva para ", a, ". O que você digitou continua aqui.");
  }
  // por e-mail: a mensagem é montada aqui, a pessoa revisa e envia pelo programa dela; esta página não guarda nada
  const PARA = "suporte@dassh.com.br", ASSUNTO = "Quero testar o DASSH Code", porEmail = C.teste.forma === "email";
  const texto = (d) => ["Quero testar o DASSH Code.", "", "Nome: " + d.nome, "E-mail da conta DASSH: " + d.email, "Empresa: " + (d.empresa || "não informada"), "Para que quero usar: " + d.motivo].join("\n");
  const avisar = (t) => { $("#aviso").hidden = false; $("#aviso").textContent = t; };
  if (porEmail) {
    $("#enviar").textContent = "Preparar e-mail"; $("#copiar").hidden = false;
    $("#uso").firstChild.textContent = "O botão abre o seu programa de e-mail com a mensagem pronta. Você revisa e envia por lá. Esta página não grava o que você escreveu. Veja a ";
    const li = (b, t) => { const e = el("li"); e.append(el("b", b), t); return e; };
    $("#passos").replaceChildren(li("Você envia o pedido", "Sem cartão e sem compromisso de compra."), li("A DASSH lê e responde por e-mail", "A resposta traz os passos para começar."), li("Você testa no seu trabalho", "São " + C.teste.dias + " dias com todos os recursos do Pro."));
    $("#copiar").onclick = async () => {
      const d = conferir(); if (!d) return;
      try { await navigator.clipboard.writeText("Para: " + PARA + "\nAssunto: " + ASSUNTO + "\n\n" + texto(d)); avisar("Mensagem copiada. Cole no seu e-mail e envie para " + PARA + "."); }
      catch (_) { avisar("Não foi possível copiar. Escreva para " + PARA + "."); }
    };
  }
  function conferir() {
    const d = Object.fromEntries([...Object.keys(CAMPO), "site"].map((k) => [k, f.elements[k].value.trim()]));
    const ruins = Object.keys(CAMPO).filter((k) => { const ok = valido[k](d[k]); marcarCampo(k, ok ? "" : CAMPO[k]); return !ok; });
    if (!ruins.length) return d;
    f.elements[ruins[0]].focus(); return null;
  }
  f.addEventListener("submit", async (ev) => {
    ev.preventDefault(); const b = $("#enviar"); if (b.disabled) return;
    falha(); const d = conferir(); if (!d) return;
    if (porEmail) { location.href = "mailto:" + PARA + "?subject=" + encodeURIComponent(ASSUNTO) + "&body=" + encodeURIComponent(texto(d)); return avisar("Se o e-mail não abrir, copie a mensagem e envie para " + PARA + "."); }
    ocupado(b, true, "Enviando");
    const r = await funcao("code-pedir-teste", d);
    ocupado(b, false, "Enviar pedido");
    if (r.ok) { f.hidden = true; $("#para").textContent = d.email; $("#enviado").hidden = false; $("#enviado h3").focus({ preventScroll: true }); $("#enviado").scrollIntoView({ block: "center" }); return; }
    if (r.motivo === "campo" && CAMPO[r.campo]) { marcarCampo(r.campo, CAMPO[r.campo]); return f.elements[r.campo].focus(); }
    b.textContent = "Tentar de novo"; falha(ERRO[r.motivo] || ERRO.outro);
  });

  // ---- assinar e cancelar: só existem com a venda ligada. A sessão fica na memória desta página e some ao sair.
  let token = null; const J = $("#janela"), VOLTA = "dassh.planos.volta";
  const RECUSA = { ja_assina: "Esta conta já tem uma assinatura.", periodo_pago: "O período já pago desta conta ainda está valendo.", email_nao_confirmado: "Confirme o e-mail da sua conta DASSH e tente de novo.", aguarde: "Seu pedido anterior ainda está sendo criado. Aguarde meio minuto.",
    sem_assinatura: "Não encontramos assinatura ativa nesta conta.", limite: "Muitas tentativas seguidas. Tente de novo em uma hora.", asaas: "O serviço de pagamento não respondeu como esperado. Tente de novo em alguns minutos.", rede: "Sem conexão com o servidor. Confira a internet e tente de novo.", sessao: "Sua entrada venceu. Entre de novo." };
  const erroJ = (t) => { let e = J.querySelector(".falha"); if (!e) { e = el("div", null, "falha"); e.setAttribute("role", "alert"); J.append(e); } e.textContent = t; };
  function abrirJ(titulo, texto, ...partes) {
    const h = el("h2", titulo), x = el("button", "Fechar", "btn"); h.id = "j-titulo"; x.type = "button"; x.onclick = () => J.close();
    J.replaceChildren(h, ...(texto ? [el("p", texto)] : []), ...partes, x); if (!J.open) J.showModal();
  }
  async function contas(caminho, corpo) {
    const r = await fetch(C.nuvem + "/auth/v1/" + caminho, { method: "POST", credentials: "omit", signal: AbortSignal.timeout(15000), headers: { "Content-Type": "application/json", apikey: C.chavePublica }, body: JSON.stringify(corpo) });
    const d = await r.json().catch(() => ({})); if (!r.ok || !d.access_token) throw Error(r.status < 500 ? "recusa" : "servidor"); token = d.access_token;
  }
  const b64 = (x) => btoa(String.fromCharCode(...new Uint8Array(x))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  async function provedor(prov, acao) {
    const v = b64(crypto.getRandomValues(new Uint8Array(48))), d = b64(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(v)));
    sessionStorage.setItem(VOLTA, JSON.stringify({ v, acao, em: Date.now() }));
    location.href = C.nuvem + "/auth/v1/authorize?" + new URLSearchParams({ provider: prov, redirect_to: location.origin + "/code/planos/", code_challenge: d, code_challenge_method: "s256" });
  }
  function entrar(acao, seguir) {
    const g = el("button", "Continuar com Google", "btn prim"), h = el("button", "Continuar com GitHub", "btn"), fm = el("form"), m = el("input"), s = el("input"), b = el("button", "Entrar com e-mail", "btn");
    g.type = h.type = "button"; g.onclick = () => provedor("google", acao); h.onclick = () => provedor("github", acao); fm.noValidate = true;
    m.type = "email"; m.autocomplete = "username"; s.type = "password"; s.autocomplete = "current-password"; b.type = "submit";
    for (const [i, t] of [[m, "E-mail"], [s, "Senha"]]) { const l = el("label", null, "campo"); l.append(el("span", t), i); fm.append(l); } fm.append(b);
    fm.onsubmit = async (ev) => {
      ev.preventDefault(); if (!m.value.trim() || !s.value) return erroJ("Preencha o e-mail e a senha."); ocupado(b, true, "Entrando");
      try { await contas("token?grant_type=password", { email: m.value.trim(), password: s.value }); s.value = ""; seguir(); }
      catch (e) { ocupado(b, false, "Entrar com e-mail"); erroJ(e.message === "recusa" ? "E-mail ou senha não conferem." : RECUSA.rede); }
    };
    abrirJ("Entre na conta DASSH", "A assinatura fica ligada à sua conta. Se ainda não tem uma, crie no app.", g, h, fm);
  }
  async function comConta(botao, corpo, acao, seguir) {
    const texto = botao.textContent; ocupado(botao, true, "Aguarde");
    const r = await funcao("code-assinar", corpo, token);
    if (!botao.isConnected) return null;
    ocupado(botao, false, texto);
    if (!r.ok && r.motivo === "sessao") { token = null; entrar(acao, seguir); erroJ(RECUSA.sessao); return null; }
    if (!r.ok) { erroJ(RECUSA[r.motivo] || "Não foi possível concluir agora. Nada foi cobrado."); return null; }
    return r;
  }
  function assinar(o) {
    const acao = { t: "assinar", codigo: o.codigo };
    const formas = () => {
      const d = el("div", null, "formas");
      for (const [forma, nome] of [["pix", "Pix"], ["cartao", "Cartão"]]) {
        const b = el("button", nome, "btn prim"); b.type = "button"; d.append(b);
        b.onclick = async () => {
          const r = await comConta(b, { acao: "assinar", plano: o.codigo, forma }, acao, formas); if (!r) return;
          if (/^https:\/\/(www\.|sandbox\.)?asaas\.com\//.test(r.url)) location.href = r.url; else erroJ("O endereço de pagamento não é válido. Nada foi cobrado.");
        };
      }
      abrirJ("Assinar o " + o.nome, `${reais(o.preco_centavos)} ${PERIODO[o.periodicidade]}, com renovação até você cancelar. Você paga na página do Asaas; a DASSH não recebe os dados do cartão.`, d);
    };
    token ? formas() : entrar(acao, formas);
  }
  function cancelar() {
    const confirmar = () => {
      const b = el("button", "Cancelar a assinatura", "btn prim"); b.type = "button";
      b.onclick = async () => { if (await comConta(b, { acao: "cancelar" }, { t: "cancelar" }, confirmar)) abrirJ("Assinatura cancelada", "Não haverá nova cobrança. O acesso continua até o fim do período já pago."); };
      abrirJ("Cancelar a assinatura?", "A cobrança para agora e o acesso continua até o fim do período já pago. Para desistir da compra em até 7 dias com devolução, escreva para suporte@dassh.com.br.", b);
    };
    token ? confirmar() : entrar({ t: "cancelar" }, confirmar);
  }
  $("#cancelar").addEventListener("click", (e) => { e.preventDefault(); cancelar(); });
  // volta do Google ou do GitHub: retoma o que a pessoa ia fazer
  async function retomar() {
    const q = new URLSearchParams(location.search); if (!q.has("code") && !q.has("error")) return;
    let g = null; try { g = JSON.parse(sessionStorage.getItem(VOLTA)); sessionStorage.removeItem(VOLTA); } catch (_) { /* sem retomada */ }
    history.replaceState(null, "", location.pathname);
    if (!vendas.ligada || !g || Date.now() - g.em > 600000) return;
    const o = g.acao.t === "assinar" ? vendas.planos.find((x) => x.codigo === g.acao.codigo) : null, seguir = () => o ? assinar(o) : g.acao.t === "cancelar" && cancelar();
    try { if (!q.get("code")) throw Error("recusa"); await contas("token?grant_type=pkce", { auth_code: q.get("code"), code_verifier: g.v }); } catch (_) { token = null; }
    seguir(); if (!token && J.open) erroJ("A entrada não foi concluída. Tente de novo.");
  }

  // ---- folha "Mais" do celular (igual às outras páginas, sem script embutido por causa da política de segurança)
  const mb = $("#bn-mais"), mf = $("#mais"), mv = $("#bn-veu");
  if (mb && mf && mv) {
    const abrir = (s) => { mf.classList.toggle("aberta", s); mv.classList.toggle("aberto", s); mb.setAttribute("aria-expanded", String(s)); if (s) mf.querySelector("li a").focus({ preventScroll: true }); };
    mb.addEventListener("click", (e) => { e.preventDefault(); abrir(!mf.classList.contains("aberta")); }); mv.addEventListener("click", () => abrir(false));
    mf.querySelector(".bn-fechar").addEventListener("click", (e) => { e.preventDefault(); abrir(false); mb.focus(); });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape" && mf.classList.contains("aberta")) { abrir(false); mb.focus(); } });
  }

  if (!C.teste.aberto) { $("#teste").hidden = true; document.querySelectorAll('a[href="#teste"]').forEach((a) => a.hidden = true);
    document.querySelector('.botoes a[href="#planos"]').classList.add("prim");
    $("#situacao div").replaceChildren(el("b", "A venda ainda não abriu."), " Os preços abaixo são os anunciados para a abertura e nada é cobrado hoje. Os pedidos de teste também ainda não abriram."); }
  desenhar();
  if (vendas.ligada) lerVendas().then(retomar);
})();
