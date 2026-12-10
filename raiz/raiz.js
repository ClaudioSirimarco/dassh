/* DASSH IT Services — comportamento do site raiz.
   Padrão DASSH: toda animação contínua usa o mesmo período (--batida, 1,6 s) e a mesma fase,
   alinhada ao relógio de parede (performance.timeOrigin), então a batida continua igual ao trocar de página.
   prefers-reduced-motion desliga tudo. */
(() => {
  "use strict";
  const doc = document.documentElement;
  const calmo = matchMedia("(prefers-reduced-motion: reduce)");
  const BATIDA = (() => {
    const v = getComputedStyle(doc).getPropertyValue("--batida").trim();
    const n = parseFloat(v);
    return isNaN(n) ? 1600 : (v.endsWith("ms") ? n : n * 1000);
  })();

  /* ---------- relógio comum ---------- */
  const animacoes = [];
  function alinhar(anim) {
    const agora = document.timeline.currentTime;
    if (agora == null) return;
    const dur = anim.effect.getTiming().duration;
    anim.startTime = agora - ((performance.timeOrigin + agora) % dur);
  }
  function pulsar(el, quadros, vezes = 1, extra = {}) {
    if (!el || calmo.matches || !el.animate) return null;
    const anim = el.animate(quadros, { duration: BATIDA * vezes, iterations: Infinity, easing: "linear", ...extra });
    alinhar(anim);
    animacoes.push(anim);
    return anim;
  }
  // tum-tum: escala uniforme, duas batidas e repouso
  const curva = "cubic-bezier(.3,0,.3,1)";
  const TUMTUM = [
    { transform: "scale(1)", offset: 0, easing: curva },
    { transform: "scale(1.11)", offset: .09, easing: curva },
    { transform: "scale(1)", offset: .19, easing: curva },
    { transform: "scale(1.065)", offset: .27, easing: curva },
    { transform: "scale(1)", offset: .4 },
    { transform: "scale(1)", offset: 1 },
  ];
  const TUMTUM_LUZ = [
    { opacity: .35, offset: 0, easing: curva },
    { opacity: 1, offset: .09, easing: curva },
    { opacity: .5, offset: .19, easing: curva },
    { opacity: .9, offset: .27, easing: curva },
    { opacity: .35, offset: .45 },
    { opacity: .35, offset: 1 },
  ];
  function ligarBatidas(raiz = document) {
    raiz.querySelectorAll(".marca-simbolo, .veu img, .sinal-ponto, .passo-final .passo-no").forEach((el) => {
      if (!el.dataset.batendo) { el.dataset.batendo = "1"; pulsar(el, TUMTUM); }
    });
    raiz.querySelectorAll(".sinal-pulso").forEach((el) => {
      if (!el.dataset.batendo) { el.dataset.batendo = "1"; pulsar(el, TUMTUM_LUZ); }
    });
  }
  function pararBatidas() { while (animacoes.length) animacoes.pop().cancel(); document.querySelectorAll("[data-batendo]").forEach((el) => delete el.dataset.batendo); }
  calmo.addEventListener?.("change", () => { pararBatidas(); if (!calmo.matches) ligarBatidas(); });

  /* ---------- tema ---------- */
  const corTema = { escuro: "#0b0d0c", claro: "#f3f1eb" };
  function aplicarTema(tema, salvar) {
    doc.dataset.tema = tema;
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", corTema[tema]);
    document.querySelectorAll("[data-tema-botao]").forEach((b) => {
      const outro = tema === "escuro" ? "claro" : "escuro";
      b.setAttribute("aria-label", `Usar o tema ${outro}`);
      const r = b.querySelector("[data-tema-rotulo]");
      if (r) r.textContent = tema === "escuro" ? "Tema claro" : "Tema escuro";
    });
    if (salvar) try { localStorage.setItem("dassh-tema", tema); } catch (e) { /* modo privado */ }
  }
  aplicarTema(doc.dataset.tema === "claro" ? "claro" : "escuro", false);
  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-tema-botao]");
    if (b) aplicarTema(doc.dataset.tema === "escuro" ? "claro" : "escuro", true);
  });

  /* ---------- menu do celular ---------- */
  const botaoMenu = document.querySelector(".botao-menu");
  const folha = document.getElementById("menu");
  function abrirMenu(abrir) {
    if (!botaoMenu || !folha) return;
    doc.classList.toggle("menu-aberto", abrir);
    botaoMenu.setAttribute("aria-expanded", String(abrir));
    botaoMenu.querySelector("[data-menu-rotulo]").textContent = abrir ? "Fechar" : "Menu";
    folha.toggleAttribute("inert", !abrir);
    folha.setAttribute("aria-hidden", String(!abrir));
    document.querySelectorAll("main, .rodape").forEach((el) => el.toggleAttribute("inert", abrir));
    if (abrir) folha.querySelector("a")?.focus({ preventScroll: true });
  }
  if (botaoMenu && folha) {
    folha.setAttribute("inert", ""); folha.setAttribute("aria-hidden", "true");
    botaoMenu.addEventListener("click", () => abrirMenu(!doc.classList.contains("menu-aberto")));
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && doc.classList.contains("menu-aberto")) { abrirMenu(false); botaoMenu.focus(); }
    });
    matchMedia("(min-width: 900px)").addEventListener?.("change", (m) => { if (m.matches) abrirMenu(false); });
  }

  /* ---------- véu entre páginas ---------- */
  function internoNavegavel(a, e) {
    if (!a || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return false;
    if (a.target && a.target !== "_self") return false;
    if (a.hasAttribute("download") || a.dataset.semVeu !== undefined) return false;
    const url = new URL(a.href, location.href);
    if (url.origin !== location.origin) return false;
    if (url.pathname === location.pathname && url.search === location.search) return false; // âncora na mesma página
    if (/\.(pdf|zip|exe|png|jpe?g|webp|avif|svg|xml|txt)$/i.test(url.pathname)) return false;
    return url;
  }
  document.addEventListener("click", (e) => {
    const a = e.target.closest("a[href]");
    const url = internoNavegavel(a, e);
    if (!url || calmo.matches) return;
    e.preventDefault();
    try { sessionStorage.setItem("dassh-veu", String(Date.now())); } catch (er) { /* sem sessionStorage */ }
    doc.classList.add("veu-ativo");
    setTimeout(() => { location.href = url.href; }, 210);
  });
  function tirarVeu() {
    if (!doc.classList.contains("veu-ativo")) return;
    requestAnimationFrame(() => requestAnimationFrame(() => doc.classList.remove("veu-ativo", "chegando")));
  }
  if (doc.classList.contains("chegando")) {
    const limite = new Promise((r) => setTimeout(r, 450));
    Promise.race([document.fonts ? document.fonts.ready : Promise.resolve(), limite]).then(tirarVeu);
  }
  addEventListener("pageshow", (e) => { if (e.persisted) doc.classList.remove("veu-ativo", "chegando", "menu-aberto"); });

  /* ---------- cabeçalho com fio depois de rolar ---------- */
  const marco = document.createElement("div");
  marco.setAttribute("aria-hidden", "true");
  marco.style.cssText = "position:absolute;top:0;left:0;width:1px;height:8px;pointer-events:none";
  document.body.prepend(marco);
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(([en]) => doc.classList.toggle("rolou", !en.isIntersecting)).observe(marco);
  }

  /* ---------- telas: esqueleto até a imagem chegar ---------- */
  document.querySelectorAll(".tela").forEach((tela) => {
    const img = tela.querySelector("img");
    if (!img) return;
    const pronto = () => tela.classList.add("carregou");
    if (img.complete && img.naturalWidth) { tela.classList.add("carregou"); return; }
    const esq = document.createElement("span");
    esq.className = "esqueleto";
    esq.setAttribute("aria-hidden", "true");
    tela.prepend(esq);
    pulsar(esq, [{ backgroundPosition: "150% 0" }, { backgroundPosition: "-50% 0" }], 2);
    img.addEventListener("load", pronto, { once: true });
    img.addEventListener("error", pronto, { once: true });
  });

  /* ---------- revelação ao rolar (só o que está abaixo da dobra) ---------- */
  if (!calmo.matches && "IntersectionObserver" in window) {
    const io = new IntersectionObserver((itens) => {
      itens.forEach((it) => {
        if (!it.isIntersecting) return;
        it.target.classList.add("revelado");
        io.unobserve(it.target);
        setTimeout(() => it.target.classList.remove("revelar-pronto", "revelado"), 1000);
      });
    }, { rootMargin: "0px 0px -8% 0px", threshold: .08 });
    const dobra = innerHeight * .92;
    document.querySelectorAll("[data-revelar]").forEach((el) => {
      if (el.getBoundingClientRect().top > dobra) { el.classList.add("revelar-pronto"); io.observe(el); }
    });
  }

  /* ---------- traço do sinal: desenha uma vez ao abrir ---------- */
  if (!calmo.matches) {
    document.querySelectorAll(".abertura .sinal-linha").forEach((l, i) => {
      l.animate([{ transform: "scaleX(0)" }, { transform: "scaleX(1)" }], { duration: 1100, delay: 250 + i * 120, easing: "cubic-bezier(.6,0,.2,1)", fill: "backwards" });
    });
  }

  /* ---------- contato: monta o e-mail no programa do visitante (nada é enviado por este site) ---------- */
  const compor = document.querySelector("form.compor");
  if (compor) {
    compor.hidden = false;
    compor.addEventListener("submit", (e) => {
      e.preventDefault();
      const f = new FormData(compor);
      const para = compor.dataset.para;
      const frente = (f.get("frente") || "").toString();
      const nome = (f.get("nome") || "").toString().trim();
      const empresa = (f.get("empresa") || "").toString().trim();
      const prazo = (f.get("prazo") || "").toString().trim();
      const texto = (f.get("mensagem") || "").toString().trim();
      const assunto = `Projeto${frente ? " — " + frente : ""}${empresa ? " · " + empresa : ""}`;
      const corpo = [
        texto || "(descreva aqui o que você precisa resolver)", "",
        frente ? `Frente: ${frente}` : "", prazo ? `Prazo: ${prazo}` : "",
        nome ? `Nome: ${nome}` : "", empresa ? `Empresa: ${empresa}` : "",
      ].filter((l, i) => i < 2 || l).join("\n");
      location.href = `mailto:${para}?subject=${encodeURIComponent(assunto)}&body=${encodeURIComponent(corpo)}`;
    });
  }

  ligarBatidas();
})();
