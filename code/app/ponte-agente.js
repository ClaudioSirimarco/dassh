/* DASSH Code · GERADO por tools/montar_ui.py. Não edite aqui: edite ui-fonte/ponte/ e monte de novo. */
(function () {
/* 01 · ATALHO E ANDAMENTO — leva o atalho antigo do celular à plataforma e desenha a tela única de conexão (etapas concluídas, percentual, o que fazer se parar). */
// DENTRO DE OUTRA PÁGINA (iframe): um site alheio poderia induzir cliques. Nada abre: a interface some e sobra o link para fora.
// Os quadros da própria página (PDF) não carregam este arquivo.
if (window.top !== window.self) {
  const estilo = document.createElement("style");
  estilo.textContent = "body>:not(#fora-do-quadro){display:none!important}";
  document.documentElement.appendChild(estilo);
  const mostrarLink = () => {
    const a = document.createElement("a");
    a.id = "fora-do-quadro";
    a.href = location.pathname; // sem o #código: quem enquadrou não escolhe com que computador parear
    a.target = "_blank";
    a.rel = "noopener";
    a.textContent = "Abrir o DASSH Code";
    a.style.cssText = "display:block;width:max-content;margin:40px auto;font:600 16px system-ui,sans-serif;color:var(--link)";
    document.body.appendChild(a);
  };
  if (document.body) mostrarLink();
  else document.addEventListener("DOMContentLoaded", mostrarLink, { once: true });
  return;
}
// ATALHO (conectar.html salvo na tela inicial): leva direto à plataforma, que conecta com o pareamento guardado neste
// aparelho; o código do QR (#par=) segue junto e nunca vai a servidor.
if (document.documentElement.dataset.atalho === "conectar") {
  const par = /(?:^|[#&])par=[A-Za-z0-9-]{1,20}/.exec(location.hash);
  const ir = () => location.replace("index.html" + location.search + (par ? "#" + par[0].replace(/^[#&]/, "") : "#celular"));
  if (navigator.onLine) return ir();
  addEventListener("online", ir, { once: true }); // sem internet: o casco abre, avisa e segue sozinho quando ela voltar
  return document.addEventListener(
    "DOMContentLoaded",
    () => {
      const p = document.createElement("p");
      p.setAttribute("role", "status");
      p.textContent = "Sem internet. Abre sozinho quando a conexão voltar.";
      document.querySelector("main").appendChild(p);
    },
    { once: true },
  );
}
if (window.pywebview) return; // app local: nada a fazer

// =================================================================================================================
// TELA DE CONEXÃO: um componente só, no computador e no celular (estilo em cores-conectado.css). A barra e o percentual
// contam ETAPAS CONCLUÍDAS (nunca o tempo); a falha aparece na etapa em que ocorreu, com o que fazer.
// =================================================================================================================
// passos: [{id, nome, espera}]; `espera` é o conselho mostrado se a etapa demorar. aoRepetir vira o "Tentar de novo".
function criarConexao(passos, aoRepetir) {
  const el = document.createElement("section");
  el.className = "cx";
  el.setAttribute("aria-label", "Andamento da conexão");
  el.innerHTML = `<div class="cx-topo"><b class="cx-titulo"></b><span class="cx-tempo" aria-hidden="true"></span><span class="cx-pct">0%</span></div>
      <div class="cx-barra" role="progressbar" aria-label="Etapas concluídas" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><i></i></div>
      <ol class="cx-passos">${passos.map((p) => `<li data-estado="fila"><span class="cx-marca" aria-hidden="true"></span><span class="cx-nome">${p.nome}</span><small></small><span class="cx-sr"></span></li>`).join("")}</ol>
      <div class="cx-msg" role="status" aria-live="polite"></div><div class="cx-acoes"></div><div class="cx-sr cx-anuncio" role="status"></div>`;
  const $ = (s) => el.querySelector(s),
    itens = [...el.querySelectorAll("li")];
  let atual = 0,
    estado = "",
    inicio = 0,
    desde = 0,
    relogio = 0,
    fixa = false,
    demora = false;
  // só escreve se mudou: nada pisca e o leitor de tela não repete
  const texto = (n, t) => {
    if (n.textContent !== t) n.textContent = t;
  };
  function pintar() {
    const feitos = estado === "ok" ? passos.length : atual,
      pct = Math.round((feitos * 100) / passos.length);
    itens.forEach((li, i) => {
      const e = i < feitos ? "ok" : i === atual ? (estado === "falha" ? "falha" : "agora") : "fila";
      if (li.dataset.estado !== e) {
        li.dataset.estado = e;
        texto(li.lastElementChild, { ok: "concluído", agora: "em andamento", falha: "falhou", fila: "aguardando" }[e]);
        if (e === "agora") {
          li.setAttribute("aria-current", "step");
          texto($(".cx-anuncio"), passos[i].nome);
        } else li.removeAttribute("aria-current");
      }
    });
    el.dataset.estado = estado;
    texto($(".cx-pct"), pct + "%");
    $(".cx-barra").setAttribute("aria-valuenow", pct);
    $(".cx-barra i").style.width = pct + "%";
    // tudo pulsa na mesma fase (relógio comum do documento)
    if (el.getAnimations)
      requestAnimationFrame(() =>
        el.getAnimations({ subtree: true }).forEach((a) => {
          if (a.animationName) a.startTime = 0;
        }),
      );
  }
  // botões sob a mensagem: {rotulo, ao} ou {rotulo, href}; com um só, ele é o principal
  function acoes(lista) {
    $(".cx-acoes").replaceChildren(
      ...(lista || []).map((a) => {
        const b = document.createElement(a.href ? "a" : "button");
        if (a.href) {
          b.href = a.href;
          b.target = a.alvo || "_self";
          b.rel = "noopener";
        } else {
          b.type = "button";
          b.onclick = a.ao || a.aoClicar;
        }
        if (a.id) b.id = a.id;
        b.textContent = a.rotulo;
        if (a.primaria || lista.length === 1) b.className = "cx-primaria";
        return b;
      }),
    );
  }
  function avisar(t) {
    fixa = !!t;
    texto($(".cx-msg"), t || "");
  }
  function parar() {
    clearInterval(relogio);
    relogio = 0;
  }
  // cronômetro; com 3 s na mesma etapa mostra o conselho, com 10 s oferece tentar de novo
  function tic() {
    texto($(".cx-tempo"), ((performance.now() - inicio) / 1000).toFixed(1).replace(".", ",") + " s");
    if (estado !== "andando") return;
    const parado = performance.now() - desde,
      p = passos[atual];
    if (parado > 10000 && !demora) {
      demora = true;
      fixa = false;
      texto($(".cx-msg"), "Está demorando mais que o normal. " + (p.espera || ""));
      if (!$(".cx-acoes").childElementCount && aoRepetir) acoes([{ rotulo: "Tentar de novo", primaria: true, ao: aoRepetir }]);
    } else if (parado > 3000 && !fixa && !demora) texto($(".cx-msg"), p.espera || "");
  }
  function andar() {
    if (!relogio) relogio = setInterval(tic, 100);
  }
  // recomeça do zero; `desdeQuando` (relógio de performance) mantém a contagem de quem já esperava
  function iniciar(titulo, desdeQuando) {
    atual = 0;
    estado = "andando";
    demora = false;
    inicio = desdeQuando === undefined ? performance.now() : desdeQuando;
    desde = performance.now();
    el.hidden = false;
    texto($(".cx-titulo"), titulo);
    itens.forEach((li) => {
      texto(li.querySelector("small"), "");
    });
    avisar("");
    acoes();
    andar();
    tic();
    pintar();
  }
  function ir(id, detalhe) {
    let i = passos.findIndex((p) => p.id === id);
    if (i < 0) return;
    if (estado === "andando" && i < atual) return; // nunca anda para trás
    if (i !== atual || estado !== "andando") {
      atual = i;
      desde = performance.now();
      demora = false;
      avisar("");
      acoes();
    }
    estado = "andando";
    andar();
    if (detalhe) detalhar(id, detalhe);
    pintar();
  }
  function detalhar(id, t) {
    const i = passos.findIndex((p) => p.id === id);
    if (i >= 0 && t !== passos[i].nome) texto(itens[i].querySelector("small"), t);
  }
  function falhar(motivo, lista, id) {
    const i = passos.findIndex((p) => p.id === id);
    if (i >= 0) atual = i;
    estado = "falha";
    demora = false;
    parar();
    avisar(motivo);
    acoes(lista);
    pintar();
  }
  function concluir(t) {
    estado = "ok";
    parar();
    avisar(t || "");
    acoes();
    pintar();
  }
  return {
    el,
    iniciar,
    ir,
    detalhar,
    falhar,
    concluir,
    avisar,
    acoes,
    parar,
    get estado() {
      return estado;
    },
    get passo() {
      return passos[atual].id;
    },
  };
}

/* 02 · TELA DO COMPUTADOR — autorização do navegador, código do Conector e a chamada rpc() que leva cada método da api ao Python.
 * Python: agente.py. */
// estado da ligação com o Conector: socket, chamadas sem resposta e a busca em andamento
const ws_ = { sock: null, id: 0, pend: new Map(), pronto: false, tentativas: 0, busca: null, protocolo: "" };
const CHAVE_NAVEGADOR = "dassh.agente.navegador";
const RE_SEGREDO = /^[A-Za-z0-9_-]{16,128}$/;
const lerPersistente = () => {
  try {
    return localStorage.getItem(CHAVE_NAVEGADOR) || "";
  } catch (_) {
    return "";
  }
};
const gravarPersistente = (v) => {
  try {
    localStorage.setItem(CHAVE_NAVEGADOR, v);
  } catch (_) {}
};
const PORTAS = Array.from({ length: 20 }, (_, i) => 8977 + i);
const lerSessao = () => {
  try {
    return sessionStorage.getItem("dassh.agente") || "";
  } catch (_) {
    return "";
  }
};
const gravarSessao = (v) => {
  try {
    sessionStorage.setItem("dassh.agente", v);
  } catch (_) {}
};
const dormir = (ms) => new Promise((r) => setTimeout(r, ms));
// PLANO B (Safari e navegadores que bloqueiam ws://127.0.0.1 vindo de página https): o próprio Conector serve esta interface
// em http://127.0.0.1:<porta>/app/ (mesma origem, sem conteúdo misto); a página oferece "Abrir pela janela local".
const LOCAL = /^(127\.0\.0\.1|localhost)$/.test(location.hostname); // já estamos na janela local do Conector
const UA = navigator.userAgent || "";
const SAFARI = /safari/i.test(UA) && !/chrome|chromium|crios|fxios|edg|opr|android/i.test(UA);
const URL_CONECTOR = LOCAL ? "https://dassh.com.br/code/app/agente/" : "agente/";
// chama dassh-conector:// (abre o programa e entrega o segredo); uma vez por página, salvo se a pessoa tocar de novo
function abrirProtocolo(token, local = false, deNovo = false) {
  if (ws_.protocolo && !deNovo) return;
  ws_.protocolo = token;
  const a = document.createElement("a");
  a.href = "dassh-conector://iniciar?s=" + encodeURIComponent(token) + (local ? "&local=1" : "");
  a.style.display = "none";
  document.body.appendChild(a);
  try {
    a.click();
  } catch (_) {
  } finally {
    a.remove();
  }
}
// 24 bytes aleatórios em base64url: o formato que o Conector aceita
const segredoNovo = () => {
  const b = crypto.getRandomValues(new Uint8Array(24));
  return btoa(String.fromCharCode(...b))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
};

// "Sair": este navegador perde o acesso ao Conector e a chave dos avisos; para voltar, autoriza de novo
function esquecerNavegador() {
  cred = "";
  try {
    localStorage.removeItem(CHAVE_NAVEGADOR);
    localStorage.removeItem("dassh.avisos-chave");
    sessionStorage.removeItem("dassh.agente");
  } catch (_) {}
}

// ---- credenciais: #agente=PORTA.SEGREDO (o fragmento nunca vai a servidor) ou a sessão do navegador ----
let cred = "";
const m = /(?:^|[#&])agente=(\d{2,5})\.([A-Za-z0-9_-]{16,})/.exec(location.hash);
if (m) {
  cred = m[1] + "." + m[2];
  gravarSessao(cred);
  history.replaceState(null, "", location.pathname + location.search);
} else cred = lerSessao();

// ---- tela de conexão no computador ----
const painelPc = criarConexao(
  [
    {
      id: "procurando",
      nome: "Procurando o Conector",
      espera: 'Aguardando o Conector responder neste computador. Se o navegador perguntar "Abrir DASSH Conector?", clique em Abrir.',
    },
    { id: "encontrado", nome: "Conector encontrado" },
    {
      id: "autorizando",
      nome: "Autorizando este navegador",
      espera:
        'O Conector respondeu e ainda não autorizou este navegador. Se o navegador perguntar "Abrir DASSH Conector?", clique em Abrir.',
    },
    { id: "abrindo", nome: "Abrindo a plataforma", espera: "Esperando o computador abrir a sua conta e a plataforma." },
    { id: "conectado", nome: "Conectado" },
  ],
  () => (ws_.pronto ? location.reload() : acionar(true)),
);
const tela = document.createElement("div");
tela.id = "pareamento";
tela.setAttribute("role", "dialog");
tela.setAttribute("aria-modal", "true");
tela.setAttribute("aria-labelledby", "par-tit");
tela.style.cssText =
  "position:fixed;inset:0;z-index:99999;display:flex;align-items:center;justify-content:center;background:var(--fundo);color:var(--texto);font:14px/1.45 'Segoe UI',system-ui,sans-serif;padding:16px;overflow:auto";
tela.innerHTML = `<div style="width:min(460px,100%);margin:auto;background:var(--conector-painel);border:1px solid var(--borda-neutra);border-radius:14px;padding:22px;box-shadow:0 20px 60px var(--sombreado-50)">
      <h2 id="par-tit" style="margin:0 0 6px;font-size:18px">Conectar este computador</h2>
      <p style="margin:0 0 14px;color:var(--conector-suave)">Serial, SSH, PowerShell e o resto rodam aqui pelo <b>DASSH Conector</b>.
        Ele só escuta em 127.0.0.1 e só aceita este site.</p>
      <div id="par-andamento"></div>
      <div id="par-local-dica" hidden style="margin:10px 0 0;font-size:12.5px;color:var(--conector-suave)"></div>
      <details style="color:var(--conector-suave);margin-top:12px"><summary style="cursor:pointer">Conectar com código (avançado)</summary>
        <div style="display:flex;gap:8px;margin-top:8px">
          <input id="par-cred" placeholder="8977.código" autocomplete="off" spellcheck="false" aria-label="Porta e código do Conector"
            style="flex:1;min-width:0;background:var(--fundo);color:var(--texto);border:1px solid var(--borda-neutra);border-radius:8px;padding:9px 11px;font:13px Consolas,monospace">
          <button id="par-ir" style="background:var(--conector-botao);color:var(--texto);border:1px solid var(--borda-neutra);border-radius:8px;padding:0 14px;cursor:pointer">Conectar</button></div></details></div>`;
const msg = (t) => painelPc.avisar(t);
const mostrar = () => {
  if (!tela.isConnected) document.body.appendChild(tela);
  painelPc.el.classList.remove("cx-dock");
  tela.querySelector("#par-andamento").appendChild(painelPc.el);
};
// a janela local é oferecida no Safari de saída e nos outros só depois de uma falha
let pedeLocal = SAFARI && !LOCAL;
const mostrarLocal = () => {
  if (!LOCAL) pedeLocal = true;
};
// o que resolve cada falha do computador; `onde` = prefixo dos ids ("par" tela, "pc" convite, "cx" canto)
function acoesPc(tipo, onde) {
  const atualizar = { id: onde + "-atualizar", rotulo: "Atualizar o Conector", href: URL_CONECTOR, alvo: "_blank", primaria: true };
  const abrir = { id: onde + "-abrir", rotulo: "Abrir o Conector", primaria: true, ao: () => acionar(true, true) };
  const lista = tipo === "antigo" ? [atualizar] : [abrir];
  if (tipo === "ausente") lista.push({ id: onde + "-baixar", rotulo: "Baixar o Conector", href: URL_CONECTOR, alvo: "_blank" });
  if (onde !== "pc") lista.push({ id: onde + "-tentar", rotulo: "Tentar de novo", ao: () => acionar(true) });
  if (pedeLocal && tipo !== "antigo") lista.push({ id: onde + "-local", rotulo: "Abrir pela janela local", ao: () => abrirLocal() });
  if (onde === "cx") lista.push({ id: "cx-fechar", rotulo: "Fechar", ao: () => painelPc.el.remove() });
  return lista;
}
const MOTIVOS = {
  ausente: ["procurando", "O Conector não respondeu. Ele está fechado ou ainda não foi instalado neste computador."],
  recusado: ["autorizando", "O Conector está aberto, mas não autorizou este navegador. Toque em Abrir o Conector para autorizar."],
  antigo: ["encontrado", "Este Conector é antigo e não entende a autorização deste site. Atualize para continuar."],
};
function abrirLocal() {
  // plano B: a mesma interface, servida pelo Conector em http://127.0.0.1 (segredo no #fragmento)
  const alvo = lerCredencial(cred);
  if (alvo) {
    location.href = "http://127.0.0.1:" + alvo.porta + "/app/#agente=" + cred;
    return;
  }
  if (ws_.protocolo) return msg("Abra o DASSH Conector para usar a janela local.");
  const S = segredoNovo();
  abrirProtocolo(S, true);
  msg("O DASSH Conector vai abrir a plataforma numa janela local (http://127.0.0.1)…");
  const d = tela.querySelector("#par-local-dica");
  setTimeout(() => {
    d.hidden = false;
    d.innerHTML =
      'Não abriu? <a style="color:var(--link)" href="http://127.0.0.1:8977/app/#agente=8977.' +
      S +
      '">Abrir a janela local manualmente</a> (o Conector precisa estar aberto).';
  }, 4000);
}
tela.querySelector("#par-ir").onclick = async () => {
  const v = tela.querySelector("#par-cred").value.trim();
  const alvo = lerCredencial(v);
  painelPc.iniciar("Conectando com o código");
  if (!alvo) return painelPc.falhar("Confira o código do Conector (porta.código).", [], "autorizando");
  ws_.manual = true;
  const achou = await sondar(alvo.token, false, [alvo.porta], 2000);
  if (achou) aceitarConector(achou);
  else painelPc.falhar("O Conector não aceitou o código.", acoesPc("ausente", "par"), "autorizando");
};
tela.querySelector("#par-cred").onkeydown = (e) => {
  if (e.key === "Enter") tela.querySelector("#par-ir").click();
};

// ---- RPC ----
// uma chamada ao Python; a resposta volta com o mesmo id
function rpc(metodo, args) {
  return new Promise((ok, falha) => {
    if (!ws_.sock || ws_.sock.readyState !== 1) return falha(new Error("Conector desconectado"));
    const id = ++ws_.id;
    ws_.pend.set(id, { ok, falha });
    ws_.sock.send(JSON.stringify({ t: "rpc", id, m: metodo, a: args }));
  });
}
const EXTRAS = {
  // o que no navegador é feito pelo próprio navegador (o resto vai ao Conector)
  tela_cheia: async (on) => {
    try {
      if (on) await document.documentElement.requestFullscreen();
      else if (document.fullscreenElement) await document.exitFullscreen();
    } catch (_) {}
    return true;
  },
  abrir_link: async (u) => {
    if (!/^https?:\/\//i.test(u)) return false; // nada de javascript:, file: ou programa do sistema
    window.open(u, "_blank", "noopener");
    return true;
  },
};
// window.pywebview.api no navegador: qualquer nome vira chamada ao Conector
const api = new Proxy(
  {},
  {
    get: (_, nome) => {
      if (typeof nome !== "string" || nome === "then") return undefined;
      return (...a) => {
        if (nome === "conta_sair") esquecerNavegador();
        return EXTRAS[nome] ? EXTRAS[nome](...a) : rpc(nome, a);
      };
    },
  },
);
// promessa que não volta: a tela fica como está (a página vai sair, ou falta o computador)
const nunca = () => new Promise(() => {});

/* 03 · CONTA NO NAVEGADOR — login da conta DASSH direto no servidor de contas, com as mesmas funções conta_* do app.
 * Python: nuvem.py (mesmo papel no computador). */
// =================================================================================================================
// ☁ CONTA DASSH NO NAVEGADOR (portal): o login acontece aqui, direto no servidor de contas (Supabase Auth, chave PUBLICÁVEL),
// sem precisar do Conector. É a MESMA conta do app e do Conector (nuvem.py). Quando o computador conecta (Conector ou celular
// pareado), a página entrega o access token e o computador o confere no servidor e abre a mesma conta: um login só.
// "Lembrar de mim" = localStorage; sem lembrar = só esta aba (sessionStorage).
// =================================================================================================================
const NUVEM_URL = "https://hxrdhetvrejiyrfdcfjo.supabase.co",
  NUVEM_CHAVE = "sb_publishable_v8iFSJ-BblooLQidj2XXyw_iQ63m5GR";
const K_NV = "dassh.nuvem.web",
  K_PKCE = "dassh.pkce";
const VOLTA = location.origin + location.pathname;
const PROVS = [
  ["google", "Google"],
  ["azure", "Microsoft"],
  ["apple", "Apple"],
  ["github", "GitHub"],
];
const VINCULAVEIS = ["google", "github"],
  RECENTE_MS = 10 * 60 * 1000; // = nuvem.py (VINCULAVEIS, SESSAO_RECENTE_MIN)
const MSG_OUTRA_CONTA =
  "Este login já está vinculado a OUTRA conta DASSH. Nada foi mesclado. Para usá-lo aqui: entre na outra conta, desvincule esse login lá, volte a esta conta e vincule de novo.";
const TRADUZ = [
  ["invalid login credentials", "E-mail ou senha incorretos."],
  ["email not confirmed", "Confirme o seu e-mail (abra o link que enviamos) e entre de novo."],
  ["user already registered", 'Já existe uma conta com este e-mail. Use "Entrar".'],
  ["password should be at least", "A senha precisa ter pelo menos 8 caracteres."],
  ["unable to validate email address", "E-mail inválido."],
  ["email rate limit exceeded", "Muitos e-mails enviados agora. Tente de novo em alguns minutos."],
  ["for security purposes", "Aguarde alguns segundos e tente de novo."],
  ["provider is not enabled", "Este tipo de login ainda não está ativado."],
  ["already linked to another user", MSG_OUTRA_CONTA],
  ["identity_already_exists", MSG_OUTRA_CONTA],
  [
    "manual linking is disabled",
    'O vínculo de logins ainda não está habilitado no servidor (o responsável precisa ligar "Allow manual linking" no Supabase).',
  ],
  ["at least 1 identity", "Este é o seu último método de login: vincule outro antes de remover este."],
];
const nv = {
  ler() {
    for (const st of [sessionStorage, localStorage]) {
      try {
        const d = JSON.parse(st.getItem(K_NV) || "null");
        if (d && d.access_token) return d;
      } catch (_) {}
    }
    return null;
  },
  gravar(d) {
    try {
      sessionStorage.removeItem(K_NV);
      localStorage.removeItem(K_NV);
    } catch (_) {}
    if (d)
      try {
        (d.lembrar ? localStorage : sessionStorage).setItem(K_NV, JSON.stringify(d));
      } catch (_) {}
  },
  // chamada ao servidor de contas; o erro já sai em português e `semRede` separa falta de internet de recusa
  async req(metodo, caminho, corpo, token) {
    let r;
    try {
      r = await fetch(NUVEM_URL + caminho, {
        method: metodo,
        body: corpo === undefined ? undefined : JSON.stringify(corpo),
        headers: { apikey: NUVEM_CHAVE, "Content-Type": "application/json", Authorization: "Bearer " + (token || NUVEM_CHAVE) },
      });
    } catch (_) {
      const e = new Error("Sem conexão com o servidor de contas.");
      e.semRede = true;
      throw e;
    }
    const t = await r.text();
    let d = {};
    try {
      d = t ? JSON.parse(t) : {};
    } catch (_) {}
    if (!r.ok) {
      const m = (String(d.error_description || d.msg || d.message || d.error || "") + " " + String(d.error_code || "")).toLowerCase();
      const tr = TRADUZ.find(([k]) => m.includes(k));
      throw new Error(tr ? tr[1] : "O servidor de contas recusou (" + r.status + ")" + (m ? ": " + m : "."));
    }
    return d;
  },
  aceitar(r, lembrar, interativo) {
    // `interativo`: a pessoa acabou de provar quem é (senha/provedor) -> sessão RECENTE (vínculo de logins)
    const u = r.user || {},
      meta = u.user_metadata || {};
    if (!r.access_token || !u.id) throw new Error("Resposta inesperada do servidor de contas.");
    const d = {
      access_token: r.access_token,
      refresh_token: r.refresh_token || "",
      expira: Date.now() + ((+r.expires_in || 3600) - 60) * 1000,
      uid: u.id,
      email: String(u.email || meta.email || "").toLowerCase(),
      nome: meta.full_name || meta.name || meta.user_name || "",
      lembrar: !!lembrar,
    };
    const ant = nv.ler();
    d.entrou = interativo ? Date.now() : ant && ant.uid === d.uid ? ant.entrou || 0 : 0;
    nv.gravar(d);
    return d;
  },
  async valida() {
    // sessão válida (renova sozinha perto de expirar) ou null
    await nv.retorno;
    const d = nv.ler();
    if (!d) return null;
    if (Date.now() < d.expira) return d;
    if (!d.refresh_token) {
      nv.gravar(null);
      return null;
    }
    try {
      return nv.aceitar(await nv.req("POST", "/auth/v1/token?grant_type=refresh_token", { refresh_token: d.refresh_token }), d.lembrar);
    } catch (e) {
      if (!e.semRede) nv.gravar(null);
      return null;
    }
  },
  // quais logins sociais o servidor aceita (perguntado uma vez)
  async provedores() {
    if (!nv._prov)
      nv._prov = nv
        .req("GET", "/auth/v1/settings")
        .then((x) => x.external || {})
        .catch(() => ({}));
    const ext = await nv._prov;
    return PROVS.map(([id, nome]) => ({ id, nome, disponivel: !!ext[id] }));
  },
  retorno: null,
  erroRetorno: "",
};
// base64 sem +, / e =, como o PKCE pede
const b64url = (b) =>
  btoa(String.fromCharCode(...new Uint8Array(b)))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
(function retornoDoLogin() {
  // volta do Google/GitHub (PKCE): troca o código pela sessão e limpa a barra de endereços
  const qs = new URLSearchParams(location.search),
    code = qs.get("code"),
    err = qs.get("error_description") || qs.get("error"),
    errCod = qs.get("error_code") || "";
  if (!code && !err) return;
  try {
    history.replaceState(null, "", location.pathname + location.hash);
  } catch (_) {}
  let pk = null;
  try {
    pk = JSON.parse(sessionStorage.getItem(K_PKCE) || "null");
    sessionStorage.removeItem(K_PKCE);
  } catch (_) {}
  if (err || !pk) {
    const t = (err || "") + " " + errCod;
    if (pk && pk.vinculo)
      nv.aviso = {
        texto: /already|exists/i.test(t) ? MSG_OUTRA_CONTA : "Vínculo não concluído: " + (err || "cancelado") + ".",
        tipo: "erro",
      };
    else nv.erroRetorno = err ? "Login não concluído: " + err : "Login não concluído. Tente de novo.";
    return;
  }
  nv.retorno = nv
    .req("POST", "/auth/v1/token?grant_type=pkce", { auth_code: code, code_verifier: pk.v })
    .then((r) => {
      if (pk.vinculo) {
        // voltou de um VÍNCULO: tem de ser a mesma conta; nunca troca de conta nem mescla
        if ((r.user || {}).id !== pk.uid) {
          nv.aviso = { texto: "O login escolhido abriu OUTRA conta DASSH e não foi vinculado a esta. Nada foi mesclado.", tipo: "erro" };
          return;
        }
        nv.aceitar(r, pk.lembrar, false);
        nv.aviso = { texto: "Login vinculado à sua conta.", tipo: "ok" };
      } else nv.aceitar(r, pk.lembrar, true);
    })
    .catch((e) => {
      if (pk.vinculo) nv.aviso = { texto: e.message, tipo: "erro" };
      else nv.erroRetorno = e.message;
    });
})();
// no portal o "token" da tela é só um marcador: a sessão de verdade fica em nv
const contaOk = (d) => ({ ok: true, token: "web", email: d.email, nome: d.nome });
// transforma exceção no {ok:false, erro} que a tela de conta entende
const tentar = (f) =>
  f().catch((e) => ({ ok: false, erro: e.message, sem_rede: !!e.semRede, ...(e.reaut ? { reautenticar: e.reaut } : {}) }));
const CONTA_WEB = {
  // as MESMAS chamadas da tela de conta já aprovada (app.js), atendidas no navegador
  conta_estado: async () => {
    const d = await nv.valida(),
      prov = await nv.provedores();
    if (d)
      return {
        existe: true,
        logado: true,
        usuario: d.email,
        kdf: "Conta DASSH (nuvem)",
        criada: "",
        ultimo_login: "",
        sessao: { expira_ociosa_s: 0, expira_idade_s: 0 },
        nuvem: { provedores: prov, lembrado: d.email, ligada: d.email },
      };
    return { existe: true, usuario: "", nuvem: { provedores: prov, lembrado: "" } };
  },
  conta_retomar: async (tok) => ({ ok: tok === "web" && !!(await nv.valida()) }),
  conta_nuvem_retomar: async () => {
    const d = await nv.valida();
    return d ? contaOk(d) : { ok: false, erro: nv.erroRetorno || "Nada lembrado." };
  },
  conta_nuvem_entrar: (email, senha, lembrar) =>
    tentar(async () =>
      contaOk(
        nv.aceitar(
          await nv.req("POST", "/auth/v1/token?grant_type=password", { email: String(email || "").trim(), password: senha || "" }),
          lembrar,
          true,
        ),
      ),
    ),
  conta_nuvem_criar: (email, senha, lembrar, nome) =>
    tentar(async () => {
      const r = await nv.req("POST", "/auth/v1/signup?redirect_to=" + encodeURIComponent(VOLTA), {
        email: String(email || "").trim(),
        password: senha || "",
        data: { full_name: nome || "" },
      });
      if (r.access_token) return contaOk(nv.aceitar(r, lembrar, true));
      return {
        ok: false,
        confirmar: true,
        erro:
          "Enviamos um link de confirmação para " +
          String(email).trim().toLowerCase() +
          ". Abra o e-mail, confirme e depois toque em Entrar.",
      };
    }),
  conta_nuvem_oauth: async (prov, lembrar) => {
    const v = b64url(crypto.getRandomValues(new Uint8Array(32)));
    const c = b64url(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(v)));
    try {
      sessionStorage.setItem(K_PKCE, JSON.stringify({ v, lembrar: !!lembrar }));
    } catch (_) {}
    location.href =
      NUVEM_URL +
      "/auth/v1/authorize?" +
      new URLSearchParams({ provider: prov, redirect_to: VOLTA, code_challenge: c, code_challenge_method: "s256" });
    return nunca();
  },
  conta_nuvem_recuperar: (email) =>
    tentar(async () => {
      await nv.req("POST", "/auth/v1/recover?redirect_to=" + encodeURIComponent(VOLTA), { email: String(email || "").trim() });
      return { ok: true, msg: "Se existir uma conta com " + email + ", enviamos um link para criar uma senha nova." };
    }),
  conta_sair: async (_tok, todas) => {
    const d = nv.ler();
    nv.gravar(null);
    esquecerNavegador();
    if (d) nv.req("POST", "/auth/v1/logout" + (todas ? "" : "?scope=local"), {}, d.access_token).catch(() => {});
    return { ok: true };
  },
  conta_tocar: async () => ({ ok: true }),
  conta_bloquear: async () => ({ ok: false }), // no portal não há sessão local para trancar: a tela usa "sair"
  conta_hello: async () => ({ ok: true, ligado: false, disponivel: false }),
  conta_trocar_senha: (_tok, atual, nova) =>
    tentar(async () => {
      const d = await nv.valida();
      if (!d) throw new Error("Entre de novo.");
      await nv.req("POST", "/auth/v1/token?grant_type=password", { email: d.email, password: atual || "" }); // confere a atual
      await nv.req("PUT", "/auth/v1/user", { password: nova || "" }, d.access_token);
      try {
        await nv.req("POST", "/auth/v1/logout?scope=others", {}, d.access_token); // aparelho perdido perde o acesso
      } catch (_) {
        const aviso = "A senha foi trocada, mas não deu para encerrar as outras sessões. Use Sair de todas.";
        if (typeof window.toast === "function") window.toast(aviso, "aviso");
        return { ok: true, aviso };
      }
      return { ok: true };
    }),
  conta_nuvem_admin: async () => ({ admin: false }),
  conta_nuvem_plano: () =>
    tentar(async () => {
      const d = await nv.valida(),
        p = d && (await nv.req("POST", "/rest/v1/rpc/code_meu_plano", {}, d.access_token));
      return p && p.plano ? { ...p, ok: true } : { ok: false };
    }),
  conta_nuvem_uso: (_tok, plataforma, versao) =>
    tentar(async () => {
      const d = await nv.valida();
      return {
        ok:
          !!d &&
          (await nv.req("POST", "/rest/v1/rpc/code_uso_registrar", { p_plataforma: plataforma, p_versao: versao }, d.access_token)) ===
            true,
      };
    }),
  conta_entrar: async () => ({ ok: false, erro: "No portal, entre com o e-mail da sua conta DASSH (ou Google/GitHub)." }),
  conta_criar: async () => ({ ok: false, erro: "Use o seu e-mail para criar a conta DASSH." }),
  conta_recuperar: async () => ({ ok: false, erro: "Use o e-mail da sua conta DASSH para recuperar o acesso." }),
  conta_nuvem_ligar: async () => ({ ok: false, erro: "Entre com a sua conta DASSH." }),
  // ---- conta ÚNICA: métodos de login (as mesmas chamadas do app; aqui falam direto com o servidor de contas) ----
  conta_nuvem_identidades: (_tok) =>
    tentar(async () => {
      const d = await nv.valida();
      if (!d) throw new Error("Entre na sua conta DASSH primeiro.");
      const r = await identidadesWeb(d),
        av = nv.aviso;
      nv.aviso = null;
      return { ok: true, nuvem: true, email: d.email, ...r, ...(av ? { aviso: av.texto, aviso_tipo: av.tipo } : {}) };
    }),
  conta_nuvem_vincular: (_tok, provedor, senha) =>
    tentar(async () => {
      if (!VINCULAVEIS.includes(provedor)) throw new Error("Este tipo de login não pode ser vinculado.");
      let d = await nv.valida();
      if (!d) throw new Error("Entre na sua conta DASSH primeiro.");
      d = await exigirRecente(d, senha);
      const atual = await identidadesWeb(d);
      if (atual.metodos.some((m) => m.id === provedor && m.vinculado)) throw new Error("Este login já está vinculado a esta conta.");
      const v = b64url(crypto.getRandomValues(new Uint8Array(32)));
      const c = b64url(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(v)));
      const r = await nv.req(
        "GET",
        "/auth/v1/user/identities/authorize?" +
          new URLSearchParams({
            provider: provedor,
            redirect_to: VOLTA,
            code_challenge: c,
            code_challenge_method: "s256",
            skip_http_redirect: "true",
          }),
        undefined,
        d.access_token,
      );
      if (!r || typeof r.url !== "string" || !/^https:\/\//.test(r.url))
        throw new Error("O servidor de contas não devolveu o endereço de vínculo.");
      try {
        sessionStorage.setItem(K_PKCE, JSON.stringify({ v, lembrar: d.lembrar, vinculo: provedor, uid: d.uid }));
      } catch (_) {}
      location.href = r.url;
      return nunca(); // a página sai para o provedor e volta com o código (retornoDoLogin)
    }),
  conta_nuvem_desvincular: (_tok, identityId, senha) =>
    tentar(async () => {
      const iid = String(identityId || "");
      if (!/^[0-9A-Za-z-]{8,64}$/.test(iid)) throw new Error("Método de login inválido.");
      let d = await nv.valida();
      if (!d) throw new Error("Entre na sua conta DASSH primeiro.");
      d = await exigirRecente(d, senha);
      const atual = await identidadesWeb(d),
        alvo = atual.metodos.find((m) => m.identity_id === iid && m.vinculado);
      if (!alvo) throw new Error("Este método de login não existe mais nesta conta. Atualize a lista.");
      if (atual.total < 2) throw new Error("Este é o seu último método de login: vincule outro antes de remover este.");
      await nv.req("DELETE", "/auth/v1/user/identities/" + encodeURIComponent(iid), undefined, d.access_token);
      return { ok: true, nuvem: true, email: d.email, ...(await identidadesWeb(d)) };
    }),
};
async function identidadesWeb(d) {
  // espelho de nuvem.identidades()
  const u = await nv.req("GET", "/auth/v1/user", undefined, d.access_token),
    vistos = {};
  for (const it of u.identities || []) if (it && it.provider && it.identity_id) vistos[it.provider] = it;
  const nomes = Object.fromEntries(PROVS),
    ordem = ["email", ...VINCULAVEIS, ...Object.keys(vistos).filter((p) => p !== "email" && !VINCULAVEIS.includes(p))];
  const metodos = ordem.map((p) => {
    const it = vistos[p],
      dados = (it && it.identity_data) || {};
    return {
      id: p,
      nome: p === "email" ? "E-mail e senha" : nomes[p] || p,
      vinculado: !!it,
      identity_id: it ? it.identity_id : "",
      email: it ? String(dados.email || "").toLowerCase() : "",
      desde: it ? String(it.created_at || "").slice(0, 10) : "",
      vinculavel: p !== "email",
    };
  });
  const total = metodos.filter((m) => m.vinculado).length,
    atual = nv.ler() || d;
  return {
    metodos,
    total,
    pode_desvincular: total >= 2,
    conta: String(u.email || "").toLowerCase(),
    uid: u.id || "",
    recente: Date.now() - (atual.entrou || 0) <= RECENTE_MS,
    recente_min: RECENTE_MS / 60000,
    tem_senha: !!vistos.email,
  };
}
async function exigirRecente(d, senha) {
  // vincular/desvincular exige sessão recente: senão confirma a senha (ou entrar de novo)
  if (Date.now() - (d.entrou || 0) <= RECENTE_MS) return d;
  if (!senha) {
    const tem = (await identidadesWeb(d)).metodos.some((m) => m.id === "email" && m.vinculado);
    const e = new Error(
      tem
        ? "Por segurança, confirme a sua senha para mexer nos métodos de login."
        : "Por segurança, saia e entre de novo (com o Google ou o GitHub que já usa) e então volte aqui.",
    );
    e.reaut = tem ? "reautenticar" : "reentrar";
    throw e;
  }
  let r;
  try {
    r = await nv.req("POST", "/auth/v1/token?grant_type=password", { email: d.email, password: senha });
  } catch (e) {
    if (e.semRede) throw e;
    throw new Error("Senha incorreta.");
  }
  if ((r.user || {}).id !== d.uid) throw new Error("Esta senha não é da conta aberta.");
  return nv.aceitar(r, d.lembrar, true);
}
// o computador conectou (Conector ou celular): abre nele a MESMA conta que a página já abriu (um login só)
async function entregarConta(chamar) {
  try {
    const d = await nv.valida();
    if (!d) return;
    const r = await Promise.race([chamar("conta_nuvem_sessao", [d.access_token]), dormir(15000).then(() => null)]);
    if (r && r.ok && r.token) sessionStorage.setItem("dassh.conta", r.token);
    else if (r && r.erro && typeof window.toast === "function") window.toast("O computador não abriu a sua conta: " + r.erro, "aviso");
  } catch (_) {} // Conector antigo (sem o método) ou sem rede: segue para a tela de conta de sempre
}

/* 04 · PROCURAR O CONECTOR — acha o Conector nas portas locais, abre o programa se preciso e refaz a ligação quando cai.
 * Python: agente.py. */
// ---- onde a conexão aparece: véu (já autorizado), canto (procura automática), convite ou tela ----
const CHAVE_PORTA = "dassh.agente.porta";
const lerPorta = () => {
  try {
    return Number(localStorage.getItem(CHAVE_PORTA)) || 0;
  } catch (_) {
    return 0;
  }
};
const veu = document.createElement("div");
veu.id = "cx-veu";
veu.innerHTML = '<img class="cx-logo" src="logo.svg" alt=""><span role="status">Conectando…</span>';
let timerCx = 0;
// o id marca na página que há uma busca em andamento
const marcarBusca = (ativa) => {
  if (ativa) painelPc.el.id = "status-conector";
  else painelPc.el.removeAttribute("id");
};
// o andamento vira cartão de canto, sem cobrir o que a pessoa está usando
function noCanto() {
  if (tela.isConnected || portal.card?.isConnected) return;
  veu.remove();
  painelPc.el.classList.add("cx-dock");
  document.body.appendChild(painelPc.el);
}
function aparecerDepois() {
  // quem já está autorizado entra antes disto e não vê etapa nenhuma
  clearTimeout(timerCx);
  timerCx = setTimeout(() => {
    if (painelPc.estado !== "andando" || tela.isConnected || portal.card?.isConnected) return;
    if (veu.isConnected) {
      painelPc.el.classList.remove("cx-dock");
      veu.appendChild(painelPc.el);
    } else if (JANELA_CONECTOR || MODO_CEL) mostrar();
    else noCanto();
  }, 700);
}
function fecharConexaoPc() {
  clearTimeout(timerCx);
  marcarBusca(false);
  painelPc.parar();
  veu.remove();
  tela.remove();
  painelPc.el.remove();
}

// "porta.segredo" -> {porta, token}, ou null
function lerCredencial(v) {
  const [p, token, ...sobra] = v.split(".");
  const porta = Number(p);
  return !sobra.length && /^\d{2,5}$/.test(p) && porta <= 65535 && RE_SEGREDO.test(token || "") ? { porta, token } : null;
}
const portasSondagem = () => (JANELA_CONECTOR ? [Number(location.port)] : PORTAS);
const codificador = new TextEncoder();
const paraHex = (v) => Array.from(new Uint8Array(v), (b) => b.toString(16).padStart(2, "0")).join("");

// A última porta que deu certo é tentada primeiro; as outras entram 250 ms depois (ou na hora, se ela recusar).
// `ms` é o prazo para NÃO ter ninguém: quando um Conector responde, ganha até 4 s para concluir (máquina carregada).
async function sondar(token, persistente, portas = portasSondagem(), ms = 300) {
  if (!RE_SEGREDO.test(token) || !crypto.subtle || ms <= 0) return null;
  const hash = await crypto.subtle.digest("SHA-256", codificador.encode(token));
  const chave = await crypto.subtle.importKey("raw", hash, { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]);
  return new Promise((ok) => {
    const abertos = new Set();
    let faltam = portas.length,
      concluido = false,
      espera = 0,
      estendido = false;
    const preferida = lerPorta(),
      primeiro = portas.length > 1 && portas.includes(preferida) ? preferida : 0;
    const fechar = (s) => {
      s.onopen = s.onmessage = s.onerror = s.onclose = null;
      if (s.readyState < 2) s.close();
    };
    const concluir = (resultado) => {
      if (concluido) return;
      concluido = true;
      clearTimeout(limite);
      clearTimeout(espera);
      for (const s of abertos) {
        if (resultado && s === resultado.sock) s.onopen = s.onmessage = s.onerror = s.onclose = null;
        else fechar(s);
      }
      abertos.clear();
      ok(resultado);
    };
    let limite = setTimeout(() => concluir(null), ms + (primeiro ? 250 : 0));
    const respondeu = () => {
      if (espera) clearTimeout(espera); // a porta preferida respondeu: as outras só entram se ela recusar
      if (estendido || concluido) return;
      estendido = true;
      clearTimeout(limite);
      limite = setTimeout(() => concluir(null), 4000);
    };
    const recusar = (s) => {
      if (s) {
        if (!abertos.delete(s)) return;
        fechar(s);
      }
      if (--faltam === 0) concluir(null);
      else if (espera) abrirResto();
    };
    const abrirPorta = (porta) => {
      let sock;
      try {
        sock = new WebSocket("ws://127.0.0.1:" + porta + "/ws");
      } catch (_) {
        return recusar();
      }
      abertos.add(sock);
      let contexto = "";
      sock.onopen = () => {
        respondeu();
        sock.send(JSON.stringify({ t: "desafio", persistente }));
      };
      sock.onerror = sock.onclose = () => recusar(sock);
      sock.onmessage = async (ev) => {
        try {
          const d = JSON.parse(ev.data);
          if (d.t === "desafio" && !contexto && RE_SEGREDO.test(d.nonce || "")) {
            contexto = d.nonce + "|" + location.origin + "|" + porta;
            if (painelPc.estado === "andando") painelPc.ir("autorizando");
            const prova = paraHex(await crypto.subtle.sign("HMAC", chave, codificador.encode("navegador|" + contexto)));
            if (abertos.has(sock)) sock.send(JSON.stringify({ t: "prova", prova }));
            return;
          }
          if (d.t === "ok" && contexto && /^[a-f0-9]{64}$/.test(d.prova || "")) {
            const prova = Uint8Array.from(d.prova.match(/../g), (v) => parseInt(v, 16));
            const valido = await crypto.subtle.verify("HMAC", chave, prova, codificador.encode("conector|" + contexto));
            if (valido && abertos.has(sock) && sock.readyState === 1)
              return concluir({ sock, porta, token, persistente, navegador: d.navegador, versao: String(d.versao || "").slice(0, 20) });
          }
          // recusa do próprio Conector: depois do desafio = não autorizou; sem desafio = versão que não conhece a prova
          if (d.t === "erro") {
            if (contexto) ws_.recusado = true;
            else ws_.antigo = true;
          }
        } catch (_) {}
        recusar(sock);
      };
    };
    const abrirResto = () => {
      clearTimeout(espera);
      espera = 0;
      if (!concluido)
        portas.forEach((porta) => {
          if (porta !== primeiro) abrirPorta(porta);
        });
    };
    if (primeiro) {
      espera = setTimeout(abrirResto, 250);
      abrirPorta(primeiro);
    } else portas.forEach(abrirPorta);
  });
}

// `abrir` = a pessoa pediu "Abrir o Conector": chama o protocolo de novo, dentro do próprio toque
function acionar(peloBotao, abrir) {
  if (ws_.pronto || portal.conector) return Promise.resolve(true);
  if (peloBotao) ws_.peloBotao = true;
  if (abrir && ws_.protocolo) abrirProtocolo(ws_.protocolo, SAFARI && !LOCAL, true);
  if (ws_.busca) return ws_.busca;
  ws_.manual = false;
  ws_.recusado = ws_.antigo = false;
  ws_.peloBotao = !!peloBotao;
  painelPc.iniciar("Conectando ao Conector");
  marcarBusca(true);
  painelPc.ir("procurando");
  if (portal.card?.isConnected) portal.card.querySelector("#pc-andamento")?.appendChild(painelPc.el);
  else if (tela.isConnected) mostrar();
  else aparecerDepois();
  ws_.busca = procurarConector(peloBotao, abrir).finally(() => {
    ws_.busca = null;
  });
  return ws_.busca;
}
// mostra o motivo onde a pessoa está: tela inteira, convite ou canto
function falhaDaBusca(peloBotao) {
  const tipo = ws_.antigo ? "antigo" : ws_.recusado ? "recusado" : "ausente",
    [passo, motivo] = MOTIVOS[tipo];
  clearTimeout(timerCx);
  marcarBusca(false);
  veu.remove();
  if (JANELA_CONECTOR || MODO_CEL || (peloBotao && !portal.ativo)) {
    mostrarLocal();
    mostrar();
    painelPc.falhar(motivo, acoesPc(tipo, "par"), passo);
  } else if (portal.card?.isConnected) painelPc.falhar(motivo, acoesPc(tipo, "pc"), passo);
  else {
    noCanto();
    painelPc.falhar(motivo, acoesPc(tipo, "cx"), passo);
  }
}

// ordem: código desta aba, autorização guardada, código novo; só então chama o programa e insiste por 30 s
async function procurarConector(peloBotao, abrir) {
  const inicioBusca = performance.now();
  const cache = lerPersistente(),
    anterior = lerCredencial(cred);
  const lancamento = ws_.protocolo || window.__segredoConector || segredoNovo();
  const pararBusca = () => ws_.manual || ws_.pronto || portal.conector;
  let achou = null;
  if (anterior && (m || !cache)) {
    achou = await sondar(anterior.token, false, [anterior.porta]);
    if (!achou && !ws_.manual) {
      cred = "";
      gravarSessao("");
    }
  }
  if (!achou && !pararBusca()) achou = await sondar(cache || lancamento, !!cache);
  if (!achou && !pararBusca() && cache && ws_.protocolo) achou = await sondar(lancamento, false);
  if (!achou && !pararBusca()) {
    if (!JANELA_CONECTOR && !MODO_CEL) entrarPortal();
    // a janela local só chama o programa quando a pessoa pede (depois de "Sair", é assim que ela se autoriza de novo)
    if (abrir || (!ws_.protocolo && !JANELA_CONECTOR)) {
      await dormir(Math.max(0, 300 - (performance.now() - inicioBusca)));
      if (!pararBusca()) abrirProtocolo(lancamento, SAFARI && !LOCAL);
      const ate = performance.now() + (ws_.antigo ? 5000 : 30000);
      let pausa = 200;
      while (performance.now() < ate && !pararBusca() && !achou) {
        const inicio = performance.now();
        const novoCache = lerPersistente();
        achou =
          novoCache && novoCache !== cache
            ? await sondar(novoCache, true, portasSondagem(), Math.min(2500, ate - performance.now()))
            : null;
        if (!achou && !pararBusca()) achou = await sondar(lancamento, false, portasSondagem(), Math.min(300, ate - performance.now()));
        if (!achou && !pararBusca()) {
          await dormir(Math.max(0, Math.min(ate - performance.now(), pausa - (performance.now() - inicio))));
          pausa = Math.min(pausa + 50, 500);
        }
      }
    }
  }
  if (pararBusca()) {
    achou?.sock.close();
    marcarBusca(false);
    return ws_.pronto || !!portal.conector;
  }
  if (achou) {
    aceitarConector(achou);
    return true;
  }
  falhaDaBusca(peloBotao || ws_.peloBotao);
  return false;
}

// achou um Conector autorizado: passa a ser a ligação da página; se ela já é o portal, oferece a plataforma conectada
function aceitarConector(achou) {
  const { sock, porta, token, persistente, navegador, versao } = achou;
  if (RE_SEGREDO.test(navegador || "")) gravarPersistente(navegador);
  if (!JANELA_CONECTOR)
    try {
      localStorage.setItem(CHAVE_PORTA, String(porta));
    } catch (_) {}
  if (!persistente) {
    cred = porta + "." + token;
    gravarSessao(cred);
  } else {
    cred = "";
    gravarSessao("");
  }
  clearTimeout(timerCx);
  marcarBusca(false);
  if (painelPc.estado !== "andando") painelPc.iniciar("Conectando ao Conector");
  painelPc.ir("abrindo");
  if (versao) painelPc.detalhar("encontrado", "versão " + versao);
  if (portal.avisado) {
    sock.close();
    const persistido = persistente || (!!navegador && lerPersistente() === navegador);
    if (performance.now() < 1000 && !portal.interagiu && (persistido || (cred && lerSessao() === cred))) return location.reload();
    portal.conector = location.pathname + location.search + (!persistido && cred ? "#agente=" + cred : "");
    portal.card?.remove();
    fecharConexaoPc();
    // a pessoa mandou conectar: entra na plataforma conectada nesta mesma aba, sem pedir outro clique
    if (ws_.peloBotao && (persistido || (cred && lerSessao() === cred))) {
      veu.lastElementChild.textContent = "Abrindo a plataforma conectada…";
      document.body.appendChild(veu);
      return location.reload();
    }
    barraPortal();
    return;
  }

  ws_.sock = sock;
  ws_.alvo = { porta, token: navegador || token, persistente: !!navegador || persistente };
  ws_.tentativas = 0;
  clearTimeout(ws_.retomada);
  sock.onmessage = (ev) => {
    let d;
    try {
      d = JSON.parse(ev.data);
    } catch (_) {
      return;
    }
    if (d.t === "res") {
      const p = ws_.pend.get(d.id);
      if (!p) return;
      ws_.pend.delete(d.id);
      d.e ? p.falha(new Error(d.e)) : p.ok(d.r);
    } else if (d.t === "ev" && /^[A-Za-z_$][\w$]*$/.test(d.fn || "") && typeof window[d.fn] === "function") {
      try {
        window[d.fn](...(d.a || []));
      } catch (e) {
        console.error("evento", d.fn, e);
      }
    }
  };
  sock.onclose = () => {
    if (ws_.sock !== sock) return;
    ws_.sock = null;
    ws_.pend.forEach((p) => p.falha(new Error("Conector desconectado")));
    ws_.pend.clear();
    agendarReconexao();
  };
  if (!ws_.pronto) {
    ws_.pronto = true;
    if (portal.ativo) {
      portal.ativo = false;
      delete window.__portal;
      barra.remove();
    }
    window.pywebview = { api };
    entregarConta(rpc).finally(() => {
      window.dispatchEvent(new Event("pywebviewready"));
      if (!document.getElementById("splash"))
        fecharConexaoPc(); // com abertura na tela, quem fecha é o fim dela
      else conferirAbertura();
    });
  } else {
    painelPc.concluir();
    fecharConexaoPc();
    let tok = "";
    try {
      tok = sessionStorage.getItem("dassh.conta") || "";
    } catch (_) {}
    if (tok)
      rpc("conta_retomar", [tok])
        .then((r) => {
          if (!r?.ok && typeof window.contaBloqueada === "function") window.contaBloqueada("expirou");
        })
        .catch(() => {});
  }
}

const RETOMADAS = [150, 500, 1000, 2000, 4000, 5000];
async function retomarAgora() {
  // um toque vale na hora, mesmo com uma tentativa ainda no ar
  if (!ws_.aguardando) return;
  clearTimeout(ws_.retomada);
  const vez = (ws_.vez = (ws_.vez || 0) + 1);
  const { porta, token, persistente } = ws_.alvo;
  painelPc.ir("procurando");
  painelPc.avisar("Tentativa " + ws_.tentativas + "…");
  const achou = await sondar(token, persistente, persistente && ws_.tentativas < 3 ? portasSondagem() : [porta], 1000);
  if (vez !== ws_.vez || !ws_.aguardando) return achou?.sock.close();
  ws_.aguardando = false;
  if (achou) aceitarConector(achou);
  else agendarReconexao();
}
// a ligação caiu: tenta com intervalos crescentes e, depois de 40 vezes, pede ajuda à pessoa
function agendarReconexao() {
  if (ws_.tentativas >= 40) {
    marcarBusca(false);
    return painelPc.falhar(
      "O Conector foi fechado ou parou de responder.",
      [
        { rotulo: "Abrir o Conector", primaria: true, ao: () => abrirProtocolo(ws_.protocolo || segredoNovo(), false, true) },
        {
          rotulo: "Tentar de novo",
          ao: () => {
            ws_.tentativas = 0;
            agendarReconexao();
            retomarAgora();
          },
        },
      ],
      "procurando",
    );
  }
  if (ws_.tentativas === 0 || painelPc.estado !== "andando") painelPc.iniciar("Reconectando ao Conector");
  marcarBusca(true);
  noCanto();
  painelPc.acoes([{ rotulo: "Tentar agora", primaria: true, ao: retomarAgora }]);
  ws_.aguardando = true;
  ws_.retomada = setTimeout(retomarAgora, RETOMADAS[Math.min(ws_.tentativas++, RETOMADAS.length - 1)]);
}
addEventListener("online", () => retomarAgora());
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible") retomarAgora();
});

/* 05 · CELULAR: PAREAR — ler o QR, parear com o computador do dono e conectar.
 * Conversa com: ui/ponte-remota.js, conectado.py.
 * Cuidado: o código pode vir num link de outra pessoa. Nada da conta vai para o PC antes de a pessoa confirmar o número na tela. */
// =================================================================================================================
// 📱 CELULAR: "Conectar ao meu computador" — a MESMA interface operando o PC pareado, com a mesma ponte (RPC api.* + eventos
// window[fn](...)) indo pelo canal cifrado de ponta a ponta do pareamento (ponte-remota.js + conectado.py) em vez de 127.0.0.1.
// =================================================================================================================
const CELULAR = /iPhone|iPad|iPod|Android|Mobile/i.test(UA);
// O portal decide se precisa carregar o canal antes de importar o módulo.
const lerParesGuardados = () => {
  try {
    return JSON.parse(localStorage.getItem("dassh-cel-v1") || "null");
  } catch (_) {
    return null;
  }
};
const lerPar = () => {
  if (rem.R) return rem.R.ler();
  const d = lerParesGuardados();
  const a = Array.isArray(d?.pcs) ? d.pcs.find((p) => p?.dev === d.ativo) : d;
  return a?.pc ? a : null;
};
// O iPhone fecha sozinho o app que ficou em segundo plano. Quem saiu SEM desconectar há menos de 1 h volta direto para onde estava.
const EM_USO = "dassh.em-uso",
  VOLTA_MS = 3600000;
const lerRem = () => {
  try {
    return sessionStorage.getItem("dassh.remoto") === "1" || (CELULAR && Date.now() - (+localStorage.getItem(EM_USO) || 0) < VOLTA_MS);
  } catch (_) {
    return false;
  }
};
const gravarRem = (v) => {
  try {
    if (v) sessionStorage.setItem("dassh.remoto", "1");
    else {
      sessionStorage.removeItem("dassh.remoto");
      localStorage.removeItem(EM_USO);
    }
  } catch (_) {}
};
const marcarUso = () => {
  try {
    if (
      CELULAR &&
      typeof CONTA !== "undefined" &&
      CONTA.aparelho?.sem_expirar &&
      document.body.classList.contains("remoto-cel") &&
      sessionStorage.getItem("dassh.remoto") === "1"
    )
      localStorage.setItem(EM_USO, Date.now());
  } catch (_) {}
};
setInterval(marcarUso, 20000);
document.addEventListener("visibilitychange", marcarUso);
// abertura do atalho: a pessoa escolhe para onde ir; a resposta vale até fechar o app (recarregar a página não pergunta de novo)
const lerSemPc = () => {
  try {
    return sessionStorage.getItem("dassh.sem-pc") === "1";
  } catch (_) {
    return false;
  }
};
const gravarSemPc = (v) => {
  try {
    v ? sessionStorage.setItem("dassh.sem-pc", "1") : sessionStorage.removeItem("dassh.sem-pc");
  } catch (_) {}
};
const mPar = /(?:^|[#&])par=([A-Za-z0-9-]{1,20})/.exec(location.hash);
const codPar = mPar ? mPar[1].toUpperCase().replace(/[^A-Z0-9]/g, "") : "";
const pedeCel = /(?:^|[#&])celular(?:$|&)/.test(location.hash);
// código fora do histórico; só depois dos scripts adiados (pwa-celular.js lê o #fragmento para registrar o casco no iPhone)
const limparEndereco = () => {
  try {
    history.replaceState(null, "", location.pathname + location.search);
  } catch (_) {}
};
if (codPar || pedeCel) {
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", limparEndereco, { once: true });
  else limparEndereco();
}
const JANELA_CONECTOR = LOCAL && /^\/app(\/|$)/.test(location.pathname); // a janela local servida pelo próprio Conector
const MODO_CEL =
  !JANELA_CONECTOR && !m && (CELULAR || (/Macintosh/.test(UA) && navigator.maxTouchPoints > 1) || !!codPar || pedeCel || lerRem());
const escH = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const rem = { R: null, info: null, minhas: new Set(), anexadas: new Set(), soltas: new Set(), prontoUI: false, ativo: false };
window.__remoto = rem; // (testes) estado visível — nenhuma chave fica aqui

let canalCarregando;
// rede fraca do celular: tenta de novo sozinho (outro endereço, porque alguns navegadores guardam a falha do módulo)
const importarCanal = (n) =>
  import("./ponte-remota.js" + (n ? "?t=" + n : "")).catch((e) => {
    if (n > 2) throw e;
    return dormir(700 * (n + 1)).then(() => importarCanal(n + 1));
  });
function carregarCanal() {
  // mqtt.min.js (script comum) + ponte-remota.js (módulo com a criptografia), só quando precisa
  if (rem.R) return Promise.resolve(rem.R);
  if (canalCarregando) return canalCarregando;
  canalCarregando = new Promise((ok, falha) => {
    if (window.mqtt) return ok();
    const s = document.createElement("script");
    s.src = "vendor/mqtt.min.js";
    s.onload = ok;
    s.onerror = () => falha(new Error("não consegui carregar o canal (vendor/mqtt.min.js)"));
    document.head.appendChild(s);
  })
    .then(() => importarCanal(0))
    .then((R) => {
      prepararCanal(R);
      rem.R = R;
      return R;
    })
    .finally(() => {
      canalCarregando = null;
    });
  return canalCarregando;
}

const painelCel = criarConexao(
  [
    { id: "servidor", nome: "Falando com o servidor", espera: "Aguardando o servidor de retransmissão. Confira a internet do celular." },
    {
      id: "pc",
      nome: "PC encontrado",
      espera: "Aguardando o PC responder. Ele precisa estar ligado, com o DASSH Code aberto e “Disponível para meus aparelhos”.",
    },
    { id: "chave", nome: "Conferindo a chave", espera: "Conferindo a chave deste aparelho com o PC." },
    { id: "tela", nome: "Abrindo a plataforma no PC", espera: "Esperando o PC abrir a plataforma." },
    { id: "conta", nome: "Entrando na sua conta", espera: "Esperando o PC abrir a sua conta." },
    { id: "ambiente", nome: "Carregando o ambiente", espera: "O PC está enviando as suas preferências e portas." },
    { id: "sessoes", nome: "Trazendo as sessões abertas", espera: "O PC está enviando as sessões abertas." },
  ],
  () => tentarDeNovoCel(),
);
const telaCel = document.createElement("div");
telaCel.id = "tela-celular";
telaCel.setAttribute("role", "dialog");
telaCel.setAttribute("aria-modal", "true");
telaCel.setAttribute("aria-labelledby", "rc-tit");
telaCel.style.cssText =
  "position:fixed;inset:0;z-index:99999;display:flex;align-items:center;justify-content:center;background:var(--superficie-recuada);color:var(--texto);font:15px/1.45 -apple-system,'Segoe UI',Roboto,sans-serif;overflow:auto;padding:16px;padding-top:calc(16px + env(safe-area-inset-top));padding-bottom:calc(16px + env(safe-area-inset-bottom))";
const BTN = "border:0;border-radius:14px;padding:16px;font:700 17px inherit;cursor:pointer;width:100%";
const CAMPO =
  "width:100%;box-sizing:border-box;background:var(--cel-campo);color:var(--texto);border:1px solid var(--cel-borda);border-radius:10px;padding:12px;font-size:16px";
telaCel.innerHTML = `<div style="width:min(440px,100%);margin:auto;text-align:center">
      <img class="cx-logo" src="logo.svg" alt="">
      <div style="font-weight:800;font-size:22px;letter-spacing:.5px;margin-bottom:4px">DASSH Code</div>
      <p id="rc-tit" style="margin:0 0 22px;color:var(--cel-suave)">Use o seu computador daqui: abas, shell, serial no cabo console, evidências e Biblioteca.</p>
      <button id="rc-conectar" style="${BTN};background:var(--cel-acento);color:var(--cel-sobre-acento)">📱 Conectar ao meu computador</button>
      <div id="rc-escolha" hidden></div>
      <div id="rc-andamento"></div>
      <div id="rc-msg" role="status" aria-live="polite" style="min-height:24px;margin:14px 0 0;color:var(--conector-texto)"></div>
      <div id="rc-sas" hidden style="margin:10px 0 0;color:var(--cel-suave)">Número de conferência (confira no PC):
        <div id="rc-sas-n" style="font:700 26px Consolas,monospace;letter-spacing:4px;color:var(--verde-cl);margin-top:4px"></div></div>
      <div id="rc-par" hidden style="text-align:left;background:var(--cel-painel);border:1px solid var(--cel-borda);border-radius:14px;padding:16px;margin-top:16px">
        <b style="display:block;margin-bottom:6px">Primeira vez neste celular?</b>
        <p style="margin:0 0 10px;color:var(--cel-suave);font-size:14px">No computador, abra o DASSH Code e toque em <b>📱 Celular → Parear celular</b>.
          Leia o QR que aparece nele, ou digite o código.</p>
        <button id="rc-ler" type="button" style="${BTN};margin-bottom:12px;background:var(--cel-acento);color:var(--cel-sobre-acento)">Escanear o QR</button>
        <input id="rc-codigo" placeholder="ABCD-EFGH-JKLM" maxlength="16" autocomplete="off" autocapitalize="characters" spellcheck="false" aria-label="Código de pareamento"
          style="${CAMPO};font:600 20px Consolas,monospace;letter-spacing:2px;text-align:center;text-transform:uppercase">
        <input id="rc-nome" maxlength="40" placeholder="Nome deste aparelho" aria-label="Nome deste aparelho" style="${CAMPO};margin-top:8px">
        <button id="rc-parear" style="${BTN};margin-top:12px;background:transparent;border:1px solid var(--cel-borda);color:var(--cel-texto,var(--texto))">Parear e conectar</button></div>
      <button id="rc-meus" hidden aria-haspopup="dialog" aria-controls="dialogo-meus-pcs">Meus PCs</button>
      <div id="rc-acoes" style="margin-top:18px;display:flex;gap:14px;justify-content:center;flex-wrap:wrap;font-size:13px">
        <a id="rc-esquecer" href="#" hidden style="color:var(--cel-suave)">Esquecer este computador</a>
        <a id="rc-conector" href="#" style="color:var(--cel-suave)">Usar o DASSH Conector deste aparelho</a></div>
      <p style="margin:18px 0 0;font-size:12px;color:var(--conector-ajuda)">🔒 Cifrado de ponta a ponta com as chaves do pareamento (criadas aqui, nunca saem do celular).
        O servidor de retransmissão só vê dados cifrados. O PC precisa estar com “Disponível para meus aparelhos” ligado.</p></div>`;
const cmsg = (t, erro) => {
  const e = telaCel.querySelector("#rc-msg");
  e.textContent = t || "";
  e.style.color = erro ? "var(--erro-detalhe)" : "var(--conector-texto)";
};
const formularioPar = telaCel.querySelector("#rc-par");
const q = (s) => telaCel.querySelector(s) || formularioPar.querySelector(s);
q("#rc-andamento").appendChild(painelCel.el);
painelCel.el.hidden = true;
// A abertura é UMA tela: do toque no atalho até a plataforma pronta. `desde` 0 conta a partir da abertura da página.
function mostrarAbertura(d, desde) {
  q("#rc-escolha").hidden = true;
  telaCel.classList.remove("escolhendo");
  tela.remove();
  if (!telaCel.isConnected) document.body.appendChild(telaCel);
  telaCel.classList.add("abrindo");
  formularioPar.hidden = formularioPar.hidden || !dialogoPcs.contains(formularioPar);
  if (painelCel.estado !== "andando") painelCel.iniciar("Abrindo o DASSH Code", desde);
  if (d?.pc) painelCel.detalhar("pc", rem.R?.nomeDe(d) || d.pc.nome);
  cmsg("");
}
function tentarDeNovoCel() {
  if (rem.acordar) return rem.acordar();
  if (rem.ativo) return location.reload();
  conectarCel(true);
}
const falhaCel = (motivo, comRepetir) =>
  painelCel.falhar(motivo, [
    { rotulo: "Tentar de novo", primaria: true, ao: comRepetir || tentarDeNovoCel },
    { rotulo: "Parear de novo", ao: () => mostrarCel(true) },
  ]);
const atualizarAtalhoCel = () => {
  const R = rem.R,
    dados = R ? { pcs: R.listar(), ativo: R.ler()?.dev } : lerParesGuardados();
  const temOutro = Array.isArray(dados?.pcs) && dados.pcs.some((p) => p?.pc && p.dev !== dados.ativo);
  q("#rc-meus").hidden = !MODO_CEL || !temOutro;
};
const preencherNomeCel = () => {
  if (!q("#rc-nome").value)
    q("#rc-nome").value = /iPhone/.test(UA) ? "iPhone" : /iPad/.test(UA) ? "iPad" : /Android/.test(UA) ? "Android" : "Celular";
};
// Atalho aberto do zero: nada se conecta sozinho. Mostra a conta lembrada e pergunta: um dos computadores pareados, uma sessão
// nova sem computador ou parear outro. A facial é pedida uma vez só, pelo computador escolhido (é ele que confere a assinatura).
function mostrarEscolha() {
  tela.remove();
  veu.remove();
  if (!telaCel.isConnected) document.body.appendChild(telaCel);
  telaCel.classList.remove("abrindo");
  telaCel.classList.add("escolhendo");
  painelCel.parar();
  painelCel.el.hidden = true;
  formularioPar.hidden = true;
  cmsg("");
  const dados = rem.R ? { pcs: rem.R.listar(), ativo: rem.R.ler()?.dev } : lerParesGuardados();
  const pcs = (Array.isArray(dados?.pcs) ? dados.pcs : dados?.pc ? [dados] : [])
    .filter((p) => p?.pc)
    .sort((a, b) => (b.dev === dados.ativo) - (a.dev === dados.ativo) || (b.visto || 0) - (a.visto || 0));
  const quando = (v) => {
    const m = Math.round((Date.now() - v) / 60000);
    return m < 2 ? "agora há pouco" : m < 60 ? `há ${m} min` : m < 1440 ? `há ${Math.floor(m / 60)} h` : `há ${Math.floor(m / 1440)} d`;
  };
  const conta = nv.ler()?.email || "";
  const cartao = (id, ic, nome, sub, extra) =>
    `<button type="button" class="rc-op" ${id}${extra || ""}><i aria-hidden="true">${ic}</i><span><b>${escH(nome)}</b><small>${escH(sub)}</small></span></button>`;
  const e = q("#rc-escolha");
  e.hidden = false;
  e.innerHTML = `${conta ? `<p class="rc-conta">Conta: <b>${escH(conta)}</b></p>` : ""}
      ${
        pcs.length
          ? `<h2>${pcs.length > 1 ? "Seus computadores" : "Seu computador"}</h2><div role="list" class="rc-grade">${pcs
              .map(
                (p, n) =>
                  `<div role="listitem">${cartao(
                    `data-pc="${escH(p.dev)}"`,
                    "🖥",
                    p.apelido || p.pc.nome || "PC",
                    p.revogado ? "Revogado neste computador: pareie de novo" : p.visto ? "Usado " + quando(p.visto) : "Ainda não conectou",
                    p.revogado ? " disabled" : n ? "" : ' data-primeiro="1"',
                  )}</div>`,
              )
              .join("")}</div>`
          : ""
      }
      <h2>${pcs.length ? "Ou comece de outro jeito" : "Como você quer começar?"}</h2>
      <div class="rc-grade">${cartao('id="rc-sem-pc"', "＋", "Nova sessão", conta ? "Só neste celular, sem computador" : "Entre na sua conta e use só neste celular")}
      ${cartao('id="rc-novo-par"', "⛓", pcs.length ? "Parear outro computador" : "Parear com o meu computador", "Pelo QR ou pelo código que aparece nele")}</div>
      ${pcs.length ? '<button type="button" id="rc-gerir">Renomear ou esquecer computadores</button>' : ""}`;
  e.querySelectorAll("[data-pc]").forEach((b) => {
    b.onclick = () => irParaPc(b.dataset.pc);
  });
  e.querySelector("#rc-sem-pc").onclick = () => {
    gravarSemPc(true);
    entrarPortal();
  };
  e.querySelector("#rc-novo-par").onclick = () => mostrarCel(true);
  const g = e.querySelector("#rc-gerir");
  if (g)
    g.onclick = () =>
      carregarCanal()
        .then(() => abrirMeusPcs({ currentTarget: g }))
        .catch(() => cmsg("Não foi possível abrir a lista.", true));
  q("#rc-tit").textContent = "Para onde vamos?";
}
async function irParaPc(dev) {
  gravarSemPc(false);
  gravarRem(true);
  mostrarAbertura(null);
  painelCel.ir("servidor");
  try {
    const R = await carregarCanal();
    if (R.ler()?.dev !== dev) {
      limparContaRemota();
      await R.trocar(dev, { reconectar: false });
    }
  } catch (e) {
    return falhaCel(e.message || String(e), () => irParaPc(dev));
  }
  return conectarCel(true);
}
const tituloCel = q("#rc-tit").textContent;
function mostrarCel(paraParear) {
  q("#rc-tit").textContent = tituloCel;
  q("#rc-escolha").hidden = true;
  telaCel.classList.remove("escolhendo");
  tela.remove();
  if (!telaCel.isConnected) document.body.appendChild(telaCel);
  telaCel.classList.remove("abrindo");
  painelCel.parar();
  painelCel.el.hidden = true;
  const d = lerPar(),
    par = !!paraParear || !d || d.revogado;
  if (!dialogoPcs.contains(formularioPar)) formularioPar.hidden = !par;
  q("#rc-conectar").hidden = par;
  q("#rc-esquecer").hidden = !d;
  if (d && !par) q("#rc-conectar").textContent = "📱 Conectar a " + (rem.R?.nomeDe(d) || d.pc.nome);
  atualizarAtalhoCel();
  if (par) preencherNomeCel();
}
q("#rc-conectar").onclick = () => conectarCel();
q("#rc-parear").onclick = () => parearCel(q("#rc-codigo").value);
q("#rc-ler").onclick = () =>
  lerQr((cod) => {
    q("#rc-codigo").value = cod;
    parearCel(cod);
  });
q("#rc-codigo").onkeydown = (e) => {
  if (e.key === "Enter") q("#rc-parear").click();
};
q("#rc-conector").onclick = (e) => {
  e.preventDefault();
  gravarRem(false);
  telaCel.remove();
  acionar(true);
};
q("#rc-meus").onclick = async (e) => {
  const botao = e.currentTarget;
  botao.disabled = true;
  try {
    await carregarCanal();
    if (botao.isConnected) abrirMeusPcs();
  } catch (_) {
    cmsg("Não foi possível abrir Meus PCs.", true);
  } finally {
    botao.disabled = false;
  }
};
q("#rc-esquecer").onclick = async (e) => {
  e.preventDefault();
  const d = lerPar();
  if (!d || !confirm("Esquecer este computador? Para voltar a usar, será preciso parear de novo (e revogar o antigo no PC).")) return;
  try {
    const R = await carregarCanal();
    await R.esquecer(d.dev);
    limparContaRemota();
    gravarRem(false);
    mostrarCel(true);
    cmsg("");
    if (R.listar().length && MODO_CEL) abrirMeusPcs();
  } catch (_) {
    cmsg("Não foi possível esquecer este PC.", true);
  }
};

// Câmera dentro do app: o link lido pela câmera do iPhone abre no Safari, que não enxerga o app da Tela de Início (outra memória).
// A imagem é lida aqui mesmo, no aparelho; nada é gravado nem enviado.
const codigoDoQr = (t) => {
  const m =
    /[#?&]par=([A-Za-z0-9-]{12,16})(?:$|&)/.exec(String(t).trim()) ||
    /^([A-Za-z0-9]{4}-?[A-Za-z0-9]{4}-?[A-Za-z0-9]{4})$/.exec(String(t).trim());
  const c = m ? m[1].toUpperCase().replace(/-/g, "") : "";
  return c.length === 12 ? c : "";
};
let leitor = null;
const carregarLeitor = () =>
  (leitor =
    leitor ||
    (async () => {
      try {
        if (window.BarcodeDetector && (await BarcodeDetector.getSupportedFormats()).includes("qr_code")) {
          const d = new BarcodeDetector({ formats: ["qr_code"] });
          return async (cv) => (await d.detect(cv))[0]?.rawValue || "";
        }
      } catch (_) {}
      await new Promise((ok, nao) => {
        const s = document.createElement("script");
        s.src = "vendor/jsqr.js";
        s.onload = ok;
        s.onerror = () => {
          leitor = null;
          s.remove();
          nao(new Error("sem rede"));
        };
        document.head.appendChild(s);
      });
      return (cv, cx) => {
        const i = cx.getImageData(0, 0, cv.width, cv.height);
        return window.jsQR(i.data, i.width, i.height, { inversionAttempts: "attemptBoth" })?.data || "";
      };
    })());
function lerQr(achou) {
  const d = document.createElement("dialog");
  d.id = "leitor-qr";
  d.setAttribute("aria-label", "Escanear o QR do computador");
  d.innerHTML = `<video playsinline muted autoplay></video><i class="lq-mira" aria-hidden="true"></i>
      <p role="status" aria-live="polite">Abrindo a câmera…</p>
      <div class="lq-acoes"><button type="button" data-foto>Usar uma foto</button><button type="button" data-fechar>Digitar o código</button></div>
      <input type="file" accept="image/*" hidden>`;
  document.body.appendChild(d);
  d.showModal();
  const video = d.querySelector("video"),
    aviso = d.querySelector("p"),
    arq = d.querySelector("input"),
    cv = document.createElement("canvas"),
    cx = cv.getContext("2d", { willReadFrequently: true });
  let vivo = true,
    fluxo = null;
  const parar = () => {
    if (!vivo) return;
    vivo = false;
    fluxo?.getTracks().forEach((t) => t.stop());
    video.srcObject = null;
    d.remove();
  };
  const conferir = (t) => {
    const c = t && codigoDoQr(t);
    if (c) {
      try {
        navigator.vibrate?.(60);
      } catch (_) {}
      parar();
      achou(c);
    } else if (t) aviso.textContent = "Este QR não é do pareamento. No computador: Celular → Parear celular.";
    return !!c;
  };
  d.addEventListener("cancel", parar);
  d.querySelector("[data-fechar]").onclick = () => {
    parar();
    q("#rc-codigo").focus();
  };
  d.querySelector("[data-foto]").onclick = () => arq.click();
  const desenhar = (o, l, a, max) => {
    const f = Math.min(1, max / Math.max(l, a));
    cv.width = Math.round(l * f);
    cv.height = Math.round(a * f);
    cx.drawImage(o, 0, 0, cv.width, cv.height);
  };
  arq.onchange = async () => {
    const f = arq.files[0];
    arq.value = "";
    if (!f) return;
    try {
      const ler = await carregarLeitor(),
        im = await createImageBitmap(f);
      desenhar(im, im.width, im.height, 1600);
      if (!conferir(await ler(cv, cx)) && vivo) aviso.textContent = "Não achei um QR nessa foto. Chegue mais perto e tente de novo.";
    } catch (_) {
      aviso.textContent = "Não consegui abrir essa foto.";
    }
  };
  (async () => {
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error("sem câmera");
      const [f, ler] = await Promise.all([
        navigator.mediaDevices
          .getUserMedia({ audio: false, video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 720 } } })
          .then((x) => {
            fluxo = x;
            if (!vivo) x.getTracks().forEach((t) => t.stop());
            return x;
          }),
        carregarLeitor(),
      ]);
      if (!vivo) return;
      video.srcObject = f;
      await video.play().catch(() => {});
      d.classList.add("ligada");
      aviso.textContent = "Aponte para o QR que aparece no computador.";
      while (vivo) {
        if (video.videoWidth) {
          desenhar(video, video.videoWidth, video.videoHeight, 900);
          if (conferir(await ler(cv, cx))) return;
        }
        await dormir(140);
      }
    } catch (e) {
      if (!vivo) return;
      d.classList.add("sem-camera");
      fluxo?.getTracks().forEach((t) => t.stop());
      aviso.textContent = /NotAllowed|Security/.test(e?.name)
        ? "A câmera está bloqueada para o DASSH Code. Libere nos ajustes do celular, use uma foto do QR ou digite o código."
        : "Não consegui abrir a câmera. Use uma foto do QR ou digite o código.";
    }
  })();
}

async function parearCel(codigo) {
  const outroPc = dialogoPcs.contains(formularioPar);
  const mensagem = outroPc ? mensagemPcs : cmsg;
  const cod = String(codigo || "")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "");
  if (cod.length !== 12) return mensagem("O código tem 12 caracteres (ex.: ABCD-EFGH-JKLM).", true);
  if (outroPc) {
    rem.mudandoPc = true;
    q("#rc-codigo").value = "";
    q("#rc-codigo").disabled = q("#rc-nome").disabled = true;
    fecharPcs.disabled = true;
  }
  const nomeCel = (q("#rc-nome").value || "").trim().slice(0, 40) || "Celular";
  q("#rc-parear").disabled = true;
  mensagem("Pareando com segurança…");
  if (!outroPc) {
    mostrarAbertura();
    painelCel.ir("servidor");
  }
  try {
    const R = await carregarCanal();
    const d = await R.parear(cod, nomeCel);
    if (outroPc) return reabrirParaPc();
    q("#rc-sas-n").textContent = rem.sas = d.sas;
    q("#rc-sas").hidden = false;
    formularioPar.hidden = true;
    q("#rc-conectar").hidden = false;
    q("#rc-conectar").textContent = "📱 Conectar a " + d.pc.nome;
    q("#rc-esquecer").hidden = false;
    await conectarCel(true);
  } catch (e) {
    if (outroPc) mensagem(e.message || String(e), true);
    else {
      cmsg("");
      falhaCel(e.message || String(e), () => {
        mostrarCel(true);
        q("#rc-codigo").value = cod;
        parearCel(cod);
      });
    }
  } finally {
    q("#rc-parear").disabled = false;
    if (outroPc) {
      rem.mudandoPc = fecharPcs.disabled = false;
      q("#rc-codigo").disabled = q("#rc-nome").disabled = false;
      q("#rc-codigo").focus();
    }
  }
}

// Quem manda um link de pareamento manda o código do PRÓPRIO computador: só o número na tela dele prova qual é o aparelho do outro lado.
function conferirPc(nome, numero) {
  return new Promise((ok) => {
    const d = document.createElement("dialog");
    d.id = "conferir-pc";
    d.setAttribute("aria-labelledby", "cp-tit");
    d.innerHTML = `<h2 id="cp-tit">Este é o seu computador?</h2><p class="cp-pc">🖥 ${escH(nome)}</p>
      <p>Confira se o número <b>${escH(numero)}</b> aparece na tela dele (também fica na janela 📱 Celular).</p>
      <div class="cp-acoes"><button type="button" data-nao>Não é</button><button type="button" data-meu>É o meu</button></div>`;
    const responder = (v) => {
      d.remove();
      ok(v);
    };
    d.querySelector("[data-meu]").onclick = () => responder(true);
    d.querySelector("[data-nao]").onclick = () => responder(false);
    d.oncancel = (e) => e.preventDefault();
    document.body.appendChild(d);
    d.showModal();
  });
}
async function desfazerPareamento(R, dev) {
  await R.enviar({ t: "desfazer" }); // o PC apaga este celular; um PC alheio pode ignorar, e o celular esquece as chaves do mesmo jeito
  await R.esquecer(dev);
  limparContaRemota();
  gravarRem(false);
  mostrarCel(true);
  cmsg("Pareamento desfeito. Leia o QR que aparece na tela do seu computador.", true);
}

async function conectarCel(insistir) {
  const d = lerPar();
  if (!d || d.revogado) {
    mostrarCel(true);
    return cmsg(d && d.revogado ? "Este celular foi revogado no PC. Pareie de novo." : "");
  }
  if (rem.conectando) return;
  rem.conectando = true;
  q("#rc-conectar").disabled = true;
  const ate = Date.now() + (insistir ? 180000 : 0);
  mostrarAbertura(d);
  painelCel.ir("servidor");
  try {
    const R = await carregarCanal();
    atualizarAtalhoCel();
    for (;;) {
      if (rem.mudandoPc || listaPcs?.ocupada) {
        await dormir(4000);
        continue;
      }
      if (R.ler()?.dev !== d.dev) return;
      painelCel.ir("servidor");
      painelCel.detalhar("pc", R.nomeDe(d));
      try {
        await Promise.race([
          R.conectar(),
          dormir(30000).then(() => {
            throw new Error("O PC não respondeu a tempo.");
          }),
        ]);
        break;
      } catch (e) {
        if (Date.now() > ate) throw e;
        falhaCel((e.message || String(e)) + " Tentando de novo em instantes.");
        await Promise.race([
          dormir(4000),
          new Promise((ok) => {
            rem.acordar = ok;
          }),
        ]);
        rem.acordar = null;
      }
    }
    if (!rem.info) throw new Error("O PC não abriu a interface (atualize o DASSH Code no PC).");
    const par = R.ler();
    if (!par.conferido) {
      // uma vez por pareamento
      if (!(await conferirPc(R.nomeDe(par), par.sas))) return await desfazerPareamento(R, par.dev);
      R.gravar({ ...R.ler(), conferido: true });
    }
    gravarRem(true);
    entrarRemoto();
  } catch (e) {
    falhaCel(e.message || String(e));
  } finally {
    rem.conectando = false;
    q("#rc-conectar").disabled = false;
  }
}

/* 06 · CELULAR: OPERAR O COMPUTADOR — a mesma api executada no computador pareado: guias, tela, Meus PCs e barra de estado.
 * Conversa com: ui/ponte-remota.js, conectado.py.
 * Cuidado: aba do computador tem id "pc_<id>" no celular; fechar uma delas aqui só a solta, não encerra lá. */
// ---- a ponte: mesma API que a interface usa com o Conector, executada no Api do PC ----
const apiRemota = new Proxy(
  {},
  { get: (_, nome) => (typeof nome === "string" && nome !== "then" ? (...a) => chamarRemoto(nome, a) : undefined) },
);
function chamarRemoto(nome, a) {
  if (EXTRAS[nome]) return EXTRAS[nome](...a);
  const sid = typeof a[0] === "string" ? a[0] : "";
  // o terminal do celular responde sozinho às perguntas da tela (posição, tipo, foco); quem responde ao programa é o terminal do PC
  if (nome === "escrever" && sid.startsWith("pc_") && RESPOSTA_TERMINAL.test(String(a[1] || ""))) return Promise.resolve(true);
  if ((nome === "desconectar" || nome === "aba_fechar") && sid.startsWith("pc_")) {
    // fechar no celular uma aba DO PC: só solta (ela continua no PC)
    rem.anexadas.delete(sid);
    rem.soltas.add(sid);
    return Promise.resolve(true);
  }
  // Google/GitHub pelo celular: o login acontece NESTE aparelho (no PC seria recusado e abriria o navegador lá); na volta,
  // entregarConta() abre no PC a mesma conta. Vincular (já dentro da conta, com token) continua sendo feito no PC.
  if (nome === "conta_nuvem_oauth" && !a[3]) {
    if (window.DASSH_CASCA)
      return Promise.resolve({
        ok: false,
        erro: "O app do iPhone ainda não abre o login do Google/GitHub. Abra dassh.com.br/code/app no Safari ou entre com e-mail e senha.",
      });
    gravarRem(true); // ao voltar do provedor, a página reconecta no PC
    return CONTA_WEB.conta_nuvem_oauth(a[0], a[1]);
  }
  if (nome === "conectar" && sid) rem.minhas.add(sid);
  // sem canal (caiu/revogado): a tela de reconexão está à frente; a chamada fica parada em vez de virar erro solto na interface
  if (!rem.R.cel.sess) {
    rem.semCanal = (rem.semCanal || 0) + 1;
    return new Promise(() => {});
  }
  return rem.R.rpc(nome, a);
}
const RESPOSTA_TERMINAL =
  /^(?:\x1b\[[?>=]?[\d;]*(?:c|n|\$y)|\x1b\[\??\d+;\d+R|\x1b\[[IO]|\x1b\](?:4;\d+|1[0-2]);[^\x07\x1b]*(?:\x07|\x1b\\)|\x1bP[^\x1b]*\x1b\\)+$/;
function aoMsgRemota(m) {
  if (m.t === "ev" && Array.isArray(m.l)) {
    for (const it of m.l) {
      const fn = Array.isArray(it) ? it[0] : "",
        args = Array.isArray(it) && Array.isArray(it[1]) ? it[1] : [];
      if (/^[A-Za-z_$][\w$]*$/.test(fn || "") && typeof window[fn] === "function") {
        try {
          window[fn](...args);
        } catch (e) {
          console.error("evento", fn, e);
        }
      }
    }
  } else if (m.t === "abas" && Array.isArray(m.lista) && !m.bloqueado) {
    anexarAbasDoPc(m.lista);
    tempoDasGuias(m);
  } else if (m.t === "tela" && typeof m.sid === "string") {
    // tela atual de uma aba do PC: a aba aparece aqui já com o conteúdo
    const meu = m.sid.slice(((rem.info && rem.info.prefixo) || "").length),
      id = idCel(m.sid) || meu;
    if (rem.pend) rem.pend.delete(m.sid);
    if (!rem.anexadas.has(id) && !rem.minhas.has(id)) return;
    if (Array.isArray(m.g)) window.onGrade(id, ...m.g); // antes do conteúdo: cada linha no lugar certo
    if (m.d) window.termWrite(id, "\x1bc" + m.d);
  } else if (m.t === "retomado")
    window.dasshAtualizarGuias(); // o PC voltou a liberar este celular: o que saiu no intervalo é pedido de novo
  else if (m.t === "aviso" && m.msg) cmsg(String(m.msg).slice(0, 200), true);
}
function idCel(sidPc) {
  // id da aba do PC visto do celular (as abertas por ESTE celular voltam ao id original)
  const p = rem.info && rem.info.prefixo;
  if (p && sidPc.startsWith(p)) {
    const meu = sidPc.slice(p.length);
    return rem.minhas.has(meu) ? null : "pc_" + sidPc;
  }
  return "pc_" + sidPc;
}
// O relógio da guia é o do computador: conta desde que ela abriu lá, não desde que o celular entrou.
function tempoDasGuias(m) {
  const semHora = [];
  for (const x of m.lista) {
    const a =
      x && window.dasshGuia && window.dasshGuia(idCel(String(x.sid)) || String(x.sid).slice(((rem.info && rem.info.prefixo) || "").length));
    if (!a) continue;
    if (x.inicio && m.agora) a.inicio = window.inicioLocal(x.inicio, m.agora);
    else semHora.push([a, x]);
  }
  if (!semHora.length || rem.buscouHora) return;
  rem.buscouHora = true; // PC com versão anterior, que não manda a hora: vale a do histórico, se não houver dúvida de qual é a guia
  window.pywebview.api
    .historico()
    .then((h) => {
      for (const [a, x] of semHora) {
        const r = (Array.isArray(h) ? h : []).filter(
          (y) => y && y.ativa && y.nome === x.nome && y.tipo === x.tipo && String(y.alvo || "").slice(0, 80) === String(x.alvo || ""),
        );
        const t = r.length === 1 ? Date.parse(String(r[0].inicio).replace(" ", "T")) : NaN;
        if (t <= Date.now()) a.inicio = t;
      }
    })
    .catch(() => {
      rem.buscouHora = false;
    });
}
function anexarAbasDoPc(lista) {
  // abas já abertas no PC aparecem no celular (marcadas "pc_"): operar o PC é ver as abas dele
  if (!rem.prontoUI) return;
  rem.pend = rem.pend || new Set();
  const novas = [];
  for (const a of lista.slice(0, 8)) {
    if (!a || typeof a.sid !== "string" || !/^[A-Za-z0-9_-]{1,40}$/.test(a.sid)) continue;
    const id = idCel(a.sid);
    if (!id && rem.pend.has(a.sid)) pedirTela(a.sid); // aberta por este celular: só o conteúdo
    if (!id || rem.soltas.has(id)) continue;
    if (rem.anexadas.has(id)) {
      if (rem.pend.has(a.sid)) pedirTela(a.sid);
      continue;
    } // já está aqui, mas sem o conteúdo atual
    // a guia aparece JÁ; o conteúdo chega em seguida e é pedido de novo se a mensagem se perder
    const nome = "🖥 " + (String(a.nome || "").slice(0, 60) || "Aba do PC"),
      tipo = String(a.tipo || "").slice(0, 20) || "powershell",
      alvo = String(a.alvo || "").slice(0, 80);
    try {
      const ab = window.novaAba(tipo, id);
      if (!ab) continue;
      ab.tipo = tipo;
      ab.alvo = alvo;
      ab.term.write("\x1bc");
      window.setConectado(ab, true, nome);
      ab.inicio = null; // sem hora até o PC informar: melhor vazio do que errado
    } catch (e) {
      console.error("guia do PC", e);
      continue;
    }
    rem.anexadas.add(id);
    rem.pend.add(a.sid);
    novas.push(id);
    pedirTela(a.sid);
  }
  const noPc = new Set(lista.map((a) => a && a.sid));
  for (const id of [...rem.anexadas])
    if (!noPc.has(id.slice(3)) && typeof window.fecharAba === "function") {
      // fechada no PC: sai daqui também
      rem.pend.delete(id.slice(3));
      Promise.resolve(window.fecharAba(id))
        .catch(() => {})
        .then(() => {
          rem.anexadas.delete(id);
          rem.soltas.delete(id);
        });
    }
  if (novas.length && typeof window.ativar === "function") window.ativar(novas[0]);
  if (rem.chegouLista) {
    rem.chegouLista();
    rem.chegouLista = null;
  }
}
// Recusa (rosto ainda não confirmado, PC bloqueado) ou perda NÃO apaga a pendência: a próxima lista pede de novo.
async function pedirTela(sid) {
  rem.pedindo = rem.pedindo || new Set();
  if (rem.pedindo.has(sid)) return;
  rem.pedindo.add(sid);
  try {
    for (let vez = 0; vez < 5 && rem.pend.has(sid); vez++) {
      await rem.R.pedir({ t: "assistir", sid }, 6000);
      for (let i = 0; i < 10 && rem.pend.has(sid); i++) await new Promise((ok) => setTimeout(ok, 250));
    }
  } finally {
    rem.pedindo.delete(sid);
  }
}
// voltou a ligação ou o acesso: o que o PC imprimiu nesse intervalo não chegou, então a tela de cada guia é trazida de novo
window.dasshAtualizarGuias = () => {
  if (!rem.ativo || !rem.prontoUI) return;
  rem.pend = rem.pend || new Set();
  rem.anexadas.forEach((id) => rem.pend.add(id.slice(3)));
  rem.minhas.forEach((id) => window.dasshGuia?.(id)?.conectado && rem.pend.add(((rem.info && rem.info.prefixo) || "") + id));
  rem.R.enviar({ t: "listar" });
};
// Pareado = ver o computador: a abertura (app.js) espera as guias dele antes de criar uma guia vazia.
function trazerGuiasDoPc() {
  rem.prontoUI = true;
  return new Promise((ok) => {
    rem.chegouLista = ok;
    rem.R.enviar({ t: "listar" });
    setTimeout(() => {
      if (rem.chegouLista) rem.R.enviar({ t: "listar" });
    }, 2000);
    setTimeout(ok, 5000);
  });
}

const dialogoPcs = document.createElement("dialog");
dialogoPcs.id = "dialogo-meus-pcs";
dialogoPcs.setAttribute("aria-labelledby", "titulo-meus-pcs");
dialogoPcs.innerHTML = `<div class="meus-pcs-topo">
      <h2 id="titulo-meus-pcs">Meus PCs</h2><button id="fechar-meus-pcs" autofocus>Fechar</button>
    </div>
    <div id="estado-meus-pcs" role="status"></div>
    <div id="painel-meus-pcs">
      <div id="lista-remoto-pcs" role="list" aria-label="PCs pareados"></div>
      <button id="parear-outro-pc">Parear outro PC</button>
      <button id="barra-remoto-sair" hidden>Desconectar deste PC</button>
    </div>`;
const fecharPcs = dialogoPcs.querySelector("#fechar-meus-pcs");
const tituloPcs = dialogoPcs.querySelector("#titulo-meus-pcs");
const painelPcs = dialogoPcs.querySelector("#painel-meus-pcs");
const parearOutro = dialogoPcs.querySelector("#parear-outro-pc");
const statusPcs = dialogoPcs.querySelector("#estado-meus-pcs");
const sairPc = dialogoPcs.querySelector("#barra-remoto-sair");
let listaPcs, origemPcs;

function mensagemPcs(texto, erro) {
  statusPcs.textContent = texto;
  statusPcs.classList.toggle("erro", !!erro);
}

function limparContaRemota() {
  try {
    sessionStorage.removeItem("dassh.conta");
  } catch (_) {}
}

// Senha trocada ou "Sair de todas" no computador: o acesso guardado neste celular é jogado fora, uma vez por corte.
function descartarAcesso(corte) {
  const chave = "dassh.corte." + (rem.R.ler()?.dev || "");
  try {
    if (!corte || localStorage.getItem(chave) === corte) return false;
    localStorage.setItem(chave, corte);
  } catch (_) {
    return false;
  }
  limparContaRemota();
  nv.gravar(null);
  return true;
}

function reabrirParaPc() {
  // A interface começa com as abas e a conta do PC escolhido.
  limparContaRemota();
  gravarRem(true);
  location.reload();
}

function abrirMeusPcs(e) {
  if (dialogoPcs.open) return;
  if (!dialogoPcs.isConnected) document.body.appendChild(dialogoPcs);
  const R = rem.R;
  origemPcs = e?.currentTarget || q("#rc-meus");
  if (!listaPcs)
    listaPcs = R.criarListaPcs(dialogoPcs.querySelector("#lista-remoto-pcs"), {
      async conectarPc(dev) {
        if (R.cel.sess?.dev === dev && rem.ativo) return dialogoPcs.close();
        rem.mudandoPc = fecharPcs.disabled = parearOutro.disabled = true;
        mensagemPcs("Trocando de PC…");
        try {
          await R.trocar(dev, { reconectar: false });
          reabrirParaPc();
        } finally {
          rem.mudandoPc = fecharPcs.disabled = parearOutro.disabled = false;
        }
      },
      aposAlterar(eraAtivo) {
        atualizarAtalhoCel();
        if (eraAtivo) {
          gravarRem(false);
          limparContaRemota();
          if (rem.ativo) desenharBarra(false, "Desconectado do PC");
          else if (telaCel.classList.contains("escolhendo")) mostrarEscolha();
          else mostrarCel(true);
          mensagemPcs("Escolha um PC ou faça um novo pareamento.");
        } else if (rem.ativo && R.cel.sess) desenharBarraConectada();
      },
      aoErro: () => mensagemPcs("Não foi possível atualizar a lista de PCs.", true),
      focoVazio: parearOutro,
    });
  mensagemPcs("");
  sairPc.hidden = !rem.ativo;
  listaPcs.abrir();
  dialogoPcs.showModal();
}

parearOutro.onclick = () => {
  if (listaPcs.ocupada || rem.mudandoPc) return;
  mensagemPcs("");
  painelPcs.hidden = true;
  tituloPcs.textContent = "Parear outro PC";
  fecharPcs.textContent = "Voltar";
  preencherNomeCel();
  q("#rc-codigo").value = "";
  dialogoPcs.appendChild(formularioPar);
  formularioPar.hidden = false;
  q("#rc-codigo").focus();
};
fecharPcs.onclick = () => {
  if (listaPcs.ocupada || rem.mudandoPc) return;
  if (!dialogoPcs.contains(formularioPar)) return dialogoPcs.close();
  q("#rc-codigo").value = "";
  telaCel.firstElementChild.insertBefore(formularioPar, q("#rc-meus"));
  formularioPar.hidden = !telaCel.isConnected || !q("#rc-conectar").hidden;
  tituloPcs.textContent = "Meus PCs";
  fecharPcs.textContent = "Fechar";
  painelPcs.hidden = false;
  mensagemPcs("");
  listaPcs.abrir();
  parearOutro.focus();
};
dialogoPcs.oncancel = (e) => {
  e.preventDefault();
  fecharPcs.click();
};
dialogoPcs.onclose = () => {
  if (!rem.R.ler() && rem.ativo) return location.reload();
  if (telaCel.isConnected && telaCel.classList.contains("escolhendo")) mostrarEscolha(); // renomeou ou esqueceu: a lista acompanha
  if (origemPcs?.isConnected && !origemPcs.hidden) origemPcs.focus();
  else if (telaCel.isConnected) (q("#rc-conectar").hidden ? q("#rc-codigo") : q("#rc-conectar")).focus();
  else barra.querySelector("#barra-remoto-meus")?.focus();
};

const barra = document.createElement("div");
barra.id = "barra-remoto";
// Uma linha só no topo, sempre à vista: marca, a pílula com o computador (toque: trocar, parear ou desconectar) e o menu.
// No PC sem computador conectado (portal) continua como faixa acima da plataforma.
barra.innerHTML = `<button id="barra-remoto-meus" class="br-pilula" aria-haspopup="dialog" aria-controls="dialogo-meus-pcs"><i aria-hidden="true"></i><span id="barra-remoto-txt"></span><b aria-hidden="true">▾</b></button>
    <span class="br-leitor" id="barra-remoto-voz" role="status"></span>`;
barra.querySelector("#barra-remoto-meus").onclick = abrirMeusPcs;
sairPc.onclick = () => {
  if (!confirm("Desconectar do computador? As abas continuam abertas no PC.")) return;
  gravarRem(false);
  sairPc.disabled = true;
  let saida;
  try {
    saida = rem.R.desconectar();
  } catch (_) {} // recarregar antes da entrega deixava o PC achando que o celular seguia aqui
  Promise.race([Promise.resolve(saida).then(() => dormir(250)), dormir(1500)])
    .catch(() => {})
    .then(() => location.reload());
};
// "Tampa" fixa e opaca só na altura do recorte (safe-area; 0 px fora do iPhone): o Safari passa a tratar o topo como barra sólida
// e não aplica o desfoque de borda de rolagem sobre ele.
const tampa = document.createElement("div");
tampa.id = "barra-remoto-tampa";
tampa.setAttribute("aria-hidden", "true");
const telaEstreita = matchMedia("(max-width: 900px)");
function pousarBarra() {
  const menu = document.getElementById("sis-menu"),
    noTopo = !!menu && (telaEstreita.matches || !portal.ativo);
  if (noTopo) {
    if (barra.nextElementSibling !== menu) menu.before(barra);
  } else if (barra.parentElement !== document.body) document.body.insertBefore(barra, document.body.firstChild);
  barra.classList.toggle("faixa", !noTopo);
  if (!tampa.isConnected) document.body.insertBefore(tampa, document.body.firstChild);
}
telaEstreita.addEventListener("change", () => {
  if (barra.isConnected) pousarBarra();
});
function desenharBarra(on, texto, nome) {
  pousarBarra();
  barra.classList.toggle("alerta", !on);
  const t = barra.querySelector("#barra-remoto-txt"),
    voz = barra.querySelector("#barra-remoto-voz"),
    frase = nome ? texto + " " + nome : texto;
  if (voz.textContent !== frase) voz.textContent = frase;
  barra.querySelector("#barra-remoto-meus").title = frase + ". Toque para trocar de PC ou desconectar.";
  if (!nome) {
    t.textContent = texto;
    return;
  }
  // na pílula aparece só o nome do PC (o ponto verde já diz "conectado"); o leitor de tela ouve a frase inteira
  const rot = document.createElement("span"),
    pc = document.createElement("strong");
  rot.className = "br-leitor";
  rot.textContent = texto + " ";
  pc.className = "br-pc";
  pc.textContent = nome;
  t.replaceChildren(rot, pc);
}
function desenharBarraConectada() {
  const d = rem.R.ler();
  const nome = d?.apelido ? rem.R.nomeDe(d) : rem.info?.pc || rem.R.nomeDe(d);
  desenharBarra(true, "Conectado a", nome);
}

function entrarRemoto() {
  if (portal.ativo) {
    gravarRem(true);
    return location.reload();
  } // pareou/conectou a partir do portal: recarrega já pelo túnel
  const R = rem.R;
  tela.remove();
  if (rem.ativo) telaCel.remove(); // reconexão pedida de dentro da plataforma: ela já está montada
  desenharBarraConectada();
  if (!rem.ativo) {
    rem.ativo = true;
    const est = document.createElement("style"); // no celular, quem gerencia aparelhos é o PC
    est.textContent = "body.remoto-cel #btn-celular{display:none!important}";
    document.head.appendChild(est);
    document.body.classList.add("remoto-cel");
    window.pywebview = { api: apiRemota };
    window.dasshGuiasDoPc = trazerGuiasDoPc;
    const avisar = () => {
      window.dispatchEvent(new Event("pywebviewready"));
      if (!document.getElementById("splash"))
        prontoAbertura(); // sem tela de abertura do app, já está pronto
      else conferirAbertura();
    };
    const quando = () => {
      if (document.readyState === "complete") setTimeout(avisar, 0);
      else window.addEventListener("load", avisar, { once: true });
    };
    // celular confiável (ou aguardando o rosto/digital): nada de trocar tokens da nuvem, o próprio pareamento identifica o dono
    if (rem.info?.conta || rem.info?.aparelho?.confiavel) quando();
    else {
      painelCel.ir("conta");
      entregarConta((m, a) => R.rpc(m, a)).finally(quando);
    }
  }
}
function prepararCanal(R) {
  if (MODO_CEL && !dialogoPcs.isConnected) document.body.appendChild(dialogoPcs);
  R.cel.aoMsg = aoMsgRemota;
  R.cel.aoPerda = () => window.dasshAtualizarGuias(); // um pedaço não chegou: a tela certa vem de novo, em vez de ficar texto velho
  R.cel.aoEtapa = (id) => {
    if (!rem.ativo && telaCel.classList.contains("abrindo")) painelCel.ir(id);
  };
  R.cel.aoEstado = () => {
    if (dialogoPcs.open) listaPcs.atualizar();
  };
  R.cel.aoConectado = async () => {
    // a cada (re)conexão: abre a interface completa no PC
    const r = await R.pedir({ t: "ui" });
    if (r && r.ok) {
      rem.info = r;
      if (descartarAcesso(r.corte) && rem.ativo) return location.reload(); // volta à tela de entrada
      if (r.conta) {
        // celular confiável: o PC já abriu a conta para ele (sem senha, sem Google/GitHub)
        try {
          sessionStorage.setItem("dassh.conta", r.conta);
        } catch (_) {}
        if (rem.ativo && typeof window.contaRenovada === "function") window.contaRenovada(r.conta);
      } else if (rem.ativo && r.aparelho && r.aparelho.confiavel && typeof window.contaAparelhoTravada === "function")
        window.contaAparelhoTravada(r.aparelho);
      if (rem.ativo) {
        desenharBarraConectada();
        if (r.conta || !(r.aparelho && r.aparelho.confiavel)) window.dasshAtualizarGuias();
      } // esperando o rosto: quem pede é o contaAparelhoEntrar
    }
  };
  R.cel.aviso = (t, erro) => {
    if (rem.ativo) desenharBarra(false, t);
    else if (painelCel.estado === "andando") painelCel.avisar(t);
    else cmsg(t, erro);
  };
  R.cel.aoFim = (motivo, revogado) => {
    if (!rem.ativo) return cmsg(motivo, true);
    desenharBarra(false, revogado ? "Revogado no PC" : "Desconectado do PC");
    mostrarCel(revogado);
    if (revogado) {
      gravarRem(false);
      cmsg("Este celular foi revogado no PC — perdeu o acesso. Para voltar, pareie de novo.", true);
    } else cmsg((motivo || "Conexão perdida") + " — toque para reconectar.", true);
  };
}

/* 07 · PORTAL — a interface abre sem computador ligado: dados de exemplo, convite para conectar e um shell próprio. */
// =================================================================================================================
// 🌐 MODO PORTAL: a MESMA interface abre na hora, sem Conector e sem pareamento. Nada muda no layout: as abas mostram um
// shell próprio do portal (só para não ficar vazio) e, quando a pessoa pede algo que precisa de um computador, aparece o
// convite: no PC "Conectar este computador" (chama o Conector; se não responder, oferece baixar); no celular/tablet usa o
// pareamento já aprovado (túnel cifrado até o PC) ou oferece parear.
// =================================================================================================================
const TABLET = /Macintosh/.test(UA) && navigator.maxTouchPoints > 1; // iPadOS se apresenta como Mac
const MOVEL = CELULAR || TABLET;
const portal = { ativo: false, avisado: false, interagiu: false, conector: false, ultimoGesto: 0, card: null };
for (const tipo of ["pointerdown", "keydown", "wheel", "input"]) {
  addEventListener(
    tipo,
    (e) => {
      if (e.isTrusted) portal.interagiu = true;
    },
    { capture: true, passive: true },
  );
}
addEventListener(
  "pointerdown",
  () => {
    portal.ultimoGesto = Date.now();
  },
  true,
);
addEventListener(
  "keydown",
  (e) => {
    if (e.key === "Enter" || e.key === " ") portal.ultimoGesto = Date.now();
  },
  true,
);
// chamadas que a interface faz sozinha (início, temporizadores): respondem vazio/esperam, nunca abrem o convite
const PASSIVA =
  /^(inicial|portas|clientes|historico|conta_|verificar|area_transferencia|redimension|tamanho|config|envio_estado|fila_status|evid_status|pdf_ultimo|skills?_lista|listar|lista)|(_status|_estado|_listar|_lista|_ultimo)$/;
const PADRAO = {
  inicial: () => ({ cfg: {}, portas: [], evid: null, cofre: [], clientes: null, rede_temp: [], versao: "" }),
  fila_status: () => ({ atual: null, fila: [], lote: { total: 0, feitos: 0 } }),
  portas: () => {
    if (Date.now() - portal.ultimoGesto < 2000) oferecer();
    return [];
  },
  verificar_atualizacao: () => null,
};
const apiPortal = new Proxy(
  {},
  {
    get: (_, nome) => {
      if (typeof nome !== "string" || nome === "then") return undefined;
      return (...a) => {
        if (EXTRAS[nome]) return EXTRAS[nome](...a);
        if (CONTA_WEB[nome]) return CONTA_WEB[nome](...a);
        if (PADRAO[nome]) return Promise.resolve(PADRAO[nome](...a));
        if (!PASSIVA.test(nome) && Date.now() - portal.ultimoGesto < 2000) oferecer();
        return nunca(); // operação do portal que depende do computador
      };
    },
  },
);

// ---- convite para conectar (cartão discreto, no mesmo visual da tela de conexão) ----
// convite para conectar: aparece só quando a pessoa pede algo que precisa de um computador
function oferecer(motivo) {
  if (portal.conector) motivo = "Conector pronto";
  if (portal.card && portal.card.isConnected) return;
  if (painelPc.el.classList.contains("cx-dock") && !ws_.busca) painelPc.el.remove();
  const parOk = lerPar();
  if (MOVEL && parOk && !parOk.revogado) {
    // já aprovado: com um só, vai direto; com vários, pergunta qual
    gravarSemPc(false);
    if ((lerParesGuardados()?.pcs || []).filter((p) => p?.pc && !p.revogado).length < 2) gravarRem(true);
    return location.reload();
  }
  const c = document.createElement("div");
  c.id = "portal-convite";
  c.setAttribute("role", "dialog");
  c.setAttribute("aria-labelledby", "pc-tit");
  c.style.cssText =
    "position:fixed;inset:0;z-index:99998;display:flex;align-items:center;justify-content:center;background:var(--sombreado-55);padding:16px;font:14px/1.45 'Segoe UI',system-ui,-apple-system,sans-serif;color:var(--texto)";
  const par = lerPar();
  const BT = "border:0;border-radius:8px;padding:11px 16px;font-weight:600;cursor:pointer;font-size:14px";
  let corpo;
  if (MOVEL)
    corpo =
      par && !par.revogado
        ? `<p style="margin:0 0 14px;color:var(--conector-suave)">Isso roda no seu computador. Este aparelho já está pareado com <b>${escH(par.pc.nome)}</b>.</p>
         <button id="pc-ir" style="${BT};background:var(--cel-acento);color:var(--cel-sobre-acento);width:100%">📱 Conectar a ${escH(par.pc.nome)}</button>`
        : `<p style="margin:0 0 14px;color:var(--conector-suave)">Isso roda no seu computador. Pareie este aparelho uma vez e depois é só um toque.</p>
         <button id="pc-ir" style="${BT};background:var(--cel-acento);color:var(--cel-sobre-acento);width:100%">📱 Parear com meu computador</button>`;
  else
    corpo = `<p style="margin:0 0 14px;color:var(--conector-suave)">Serial, SSH, PowerShell e o resto rodam neste computador pelo <b>DASSH Conector</b>,
         um programa leve que só escuta em 127.0.0.1 e só aceita este site.</p>
       <div id="pc-andamento"></div>
       <div style="margin-top:12px"><button id="pc-ir" style="${BT};background:var(--verde);color:var(--sobre-acento-conta);width:100%">Conectar este computador</button></div>`;
  c.innerHTML = `<div style="width:min(440px,100%);max-height:100%;overflow:auto;background:var(--conector-painel);border:1px solid var(--borda-neutra);border-radius:14px;padding:20px;box-shadow:0 20px 60px var(--sombreado-50)">
        <h2 id="pc-tit" style="margin:0 0 6px;font-size:17px">${escH(motivo || "Conectar para continuar")}</h2>${corpo}
        <div style="margin-top:12px;text-align:right"><a id="pc-fechar" href="#" style="color:var(--conector-suave);font-size:13px">Continuar navegando</a></div></div>`;
  document.body.appendChild(c);
  portal.card = c;
  const fechar = () => {
    const buscando = ws_.busca;
    c.remove();
    if (buscando) noCanto();
  };
  c.querySelector("#pc-fechar").onclick = (e) => {
    e.preventDefault();
    fechar();
  };
  c.onclick = (e) => {
    if (e.target === c) fechar();
  };
  c.onkeydown = (e) => {
    if (e.key === "Escape") fechar();
  };
  const ir = c.querySelector("#pc-ir");
  ir.focus();
  if (MOVEL)
    ir.onclick = () => {
      fechar();
      if (par && !par.revogado) {
        gravarRem(true);
        location.reload();
      } // recarrega já pelo túnel aprovado
      else mostrarCel(true);
    };
  else if (portal.conector) {
    ir.textContent = "Abrir plataforma conectada";
    ir.onclick = () => window.open(portal.conector, "_blank", "noopener");
  } else {
    ir.onclick = () => conectarPeloPortal(c);
    if (ws_.busca) {
      c.querySelector("#pc-andamento").appendChild(painelPc.el);
      painelPc.el.classList.remove("cx-dock");
      ir.textContent = "Procurando…";
    }
  }
}
async function conectarPeloPortal(c) {
  const botao = c.querySelector("#pc-ir");
  botao.textContent = "Procurando…";
  painelPc.el.classList.remove("cx-dock");
  c.querySelector("#pc-andamento").appendChild(painelPc.el);
  if ((await acionar(true)) || !c.isConnected) return;
  botao.textContent = "Tentar novamente";
}

// ---- shell próprio do portal (dentro das abas que já existem: mesmo visual, só para não ficar vazio) ----
const PROMPT = "\x1b[1;32mvisitante@dassh-portal\x1b[0m:\x1b[1;34m~\x1b[0m$ ";
const linhas = new Map();
const AJUDA = [
  "Comandos do portal (rodam aqui no navegador):",
  "  ajuda | help       esta lista",
  "  conectar           liga este " + (MOVEL ? "aparelho ao seu computador pareado" : "computador (DASSH Conector)"),
  "  limpar | clear     limpa a tela",
  "  sobre              o que é o portal",
  "Qualquer outro comando precisa de um computador conectado.",
];
function boasVindas(a) {
  a.term.write(
    "\x1b[38;2;94;224;181mDASSH Code\x1b[0m — portal web. Navegue à vontade; para rodar comandos, digite \x1b[1mconectar\x1b[0m.\r\n" +
      "\x1b[90mDigite ajuda para ver os comandos do portal.\x1b[0m\r\n" +
      PROMPT,
  );
}
// edição de linha do shell do portal: Enter, apagar e Ctrl+C (ignora setas e teclas especiais)
function tecla(a, d) {
  let l = linhas.get(a.id) || "";
  for (const ch of d.replace(/\x1b\[[0-9;]*[A-Za-z~]|\x1bO./g, "")) {
    if (ch === "\r") {
      a.term.write("\r\n");
      executar(a, l.trim());
      l = "";
    } else if (ch === "\x7f" || ch === "\b") {
      if (l) {
        l = l.slice(0, -1);
        a.term.write("\b \b");
      }
    } else if (ch === "\x03") {
      a.term.write("^C\r\n" + PROMPT);
      l = "";
    } else if (ch >= " ") {
      l += ch;
      a.term.write(ch);
    }
  }
  linhas.set(a.id, l);
}
function executar(a, cmd) {
  const c = cmd.toLowerCase();
  const sai = (t) => a.term.write(t.replace(/\n/g, "\r\n") + "\r\n");
  if (!c) {
  } else if (c === "ajuda" || c === "help" || c === "?") sai(AJUDA.join("\n"));
  else if (c === "limpar" || c === "clear" || c === "cls") {
    a.term.write("\x1b[2J\x1b[3J\x1b[H");
  } else if (c === "sobre")
    sai(
      "Portal web do DASSH Code: a mesma plataforma do app.\nO que roda em equipamentos (serial, SSH, shell, nuvem, evidências) usa o seu computador,\npelo DASSH Conector ou pelo celular pareado.",
    );
  else if (c === "conectar") {
    sai("\x1b[36mAbrindo a conexão…\x1b[0m");
    oferecer();
  } else {
    sai("\x1b[33m⚡ “" + cmd.slice(0, 60) + "” precisa de um computador conectado.\x1b[0m");
    oferecer("Conectar para rodar este comando");
  }
  a.term.write(PROMPT);
}

// ---- barra fina no topo (mesmo estilo da barra do celular): lembra que dá para conectar ----
function barraPortal() {
  barra.classList.add("portal");
  pousarBarra();
  barra.innerHTML = `<span class="br-portal">🌐 Portal web · sem computador conectado</span>
      <button id="barra-portal-ir" class="br-ir">${MOVEL ? "Conectar ao PC" : "Conectar este computador"}</button>`;
  const botao = barra.querySelector("#barra-portal-ir");
  if (portal.conector) {
    barra.firstElementChild.textContent = "Conector pronto";
    const link = document.createElement("a");
    link.className = "br-ir";
    link.href = portal.conector;
    link.target = "_blank";
    link.rel = "noopener";
    link.textContent = "Abrir plataforma conectada";
    botao.replaceWith(link);
  } else
    botao.onclick = () => {
      oferecer();
      if (!MOVEL && portal.card?.isConnected) conectarPeloPortal(portal.card);
    };
}

// liga a api de exemplo e avisa o app; se outra aba autorizar o Conector, conecta sem recarregar
function entrarPortal() {
  if (portal.ativo) return;
  portal.ativo = true;
  tela.remove();
  telaCel.remove();
  veu.remove();
  if (painelPc.estado === "andando") {
    clearTimeout(timerCx);
    timerCx = setTimeout(() => {
      if (painelPc.estado === "andando" && !portal.conector) noCanto();
    }, 700);
  }
  window.__portal = { tecla, boasVindas, oferecer };
  window.pywebview = { api: apiPortal };
  barraPortal();
  if (!MODO_CEL)
    window.addEventListener("storage", async (ev) => {
      if (ev.key !== CHAVE_NAVEGADOR || portal.conector || ws_.manual || !portal.ativo) return;
      const token = lerPersistente();
      if (!token || ev.newValue !== token) return;
      // A autorização de outra aba também pode chegar enquanto a busca inicial aguarda o próximo recuo.
      // o segredo já foi aceito por outra aba: o Conector existe, então dá tempo para um loopback lento (antivírus/carga)
      const achou = await sondar(token, true, portasSondagem(), 4000);
      if (!achou) return;
      if (portal.ativo && !portal.conector && !ws_.manual && lerPersistente() === token) aceitarConector(achou);
      else achou.sock.close();
    });
  setTimeout(() => {
    if (!portal.ativo) return;
    portal.avisado = true;
    window.dispatchEvent(new Event("pywebviewready"));
  }, 0);
}
// nas telas de conexão: voltar ao portal em vez de ficar preso nelas
// o link apaga a escolha de conectar, senão a próxima abertura voltaria à mesma tela
const voltar = (onde) => {
  const a = document.createElement("a");
  a.href = "#";
  a.textContent = onde === telaCel.firstElementChild ? "Voltar às opções" : "Voltar ao portal (navegar sem conectar)";
  a.className = "rc-voltar";
  a.style.cssText = "color:var(--cel-suave);display:inline-block;margin-top:14px;font-size:13px";
  a.onclick = (e) => {
    e.preventDefault();
    gravarRem(false);
    cred = "";
    gravarSessao("");
    ws_.manual = true;
    if (onde === telaCel.firstElementChild) return location.reload();
    tela.remove();
    entrarPortal();
  };
  onde.appendChild(a);
};
voltar(tela.firstElementChild);
voltar(telaCel.firstElementChild);

/* 08 · FIM DA ABERTURA — recebe da interface as etapas da abertura, tira o véu e começa a procurar o Conector.
 * Conversa com: js/22-inicio.js (window.dasshAbertura). */
// ---- fim da abertura: a plataforma avisa (app.js -> window.dasshAbertura) ou o #splash dela sai ----
// qual andamento está na tela: o do celular, o do computador ou nenhum
const painelAtivo = () =>
  telaCel.isConnected && telaCel.classList.contains("abrindo") ? painelCel : painelPc.el.isConnected || veu.isConnected ? painelPc : null;
function prontoAbertura() {
  const p = painelAtivo();
  if (!p) return;
  p.concluir();
  if (p === painelCel) {
    telaCel.classList.add("sai");
    setTimeout(() => {
      telaCel.remove();
      telaCel.classList.remove("abrindo", "sai");
    }, 200);
    if (rem.sas && typeof window.toast === "function")
      window.toast("Número de conferência deste pareamento: " + rem.sas + ". Confira na lista de aparelhos do PC.");
    rem.sas = "";
  } else fecharConexaoPc();
}
function conferirAbertura() {
  const sp = document.getElementById("splash");
  if (window.pywebview && !window.__portal && (!sp || sp.classList.contains("sai"))) prontoAbertura();
}
// chamado pelo app: etapa em curso, pronto ou falha
window.dasshAbertura = {
  etapa(id, texto) {
    const p = painelAtivo();
    if (!p) return;
    if (p === painelCel) p.ir(id, texto);
    else if (["conta", "ambiente", "sessoes"].includes(id))
      p.ir("abrindo", texto || { conta: "sua conta", ambiente: "ambiente", sessoes: "sessões abertas" }[id]);
    else p.ir(id, texto);
  },
  pronto: prontoAbertura,
  falha(id, motivo, acoes) {
    const p = painelAtivo();
    if (!p) return;
    const lista =
      Array.isArray(acoes) && acoes.length ? acoes : [{ rotulo: "Tentar de novo", primaria: true, ao: () => location.reload() }];
    p.falhar(motivo, lista, p === painelPc ? "abrindo" : id);
  },
};
const splash = document.getElementById("splash");
if (splash) {
  const vigia = new MutationObserver(conferirAbertura);
  vigia.observe(splash, { attributes: true, attributeFilter: ["class"] });
  vigia.observe(document.body, { childList: true });
}
// a tela de conta do app pede a pessoa: a abertura sai da frente e volta quando ela entrar
const conta = document.getElementById("conta-tela");
if (conta)
  new MutationObserver(() => {
    const aberta = !conta.classList.contains("oculto");
    [telaCel, veu].forEach((e) => e.classList.toggle("cx-atras", aberta));
  }).observe(conta, { attributes: true, attributeFilter: ["class"] });
// Celular: a tela aparece já, antes do resto da página. Recarregou no meio do uso, segue no mesmo computador; abriu do zero, pergunta.
const pareados = (lerParesGuardados()?.pcs || [lerPar()]).filter((p) => p?.pc),
  soRevogados = pareados.length > 0 && pareados.every((p) => p.revogado);
const perguntar = MODO_CEL && !codPar && !(lerRem() && lerPar()) && !lerSemPc() && !soRevogados && (pedeCel || pareados.length > 0);
if (perguntar) mostrarEscolha();
else if (MODO_CEL && !codPar && lerRem() && lerPar() && !lerPar().revogado) mostrarAbertura(lerPar(), 0);

// Depois de app.js registrar os ouvintes, procura o Conector sem esperar imagens ou fontes.
// decide o começo: celular (túnel, pergunta ou portal) ou computador (procurar o Conector)
const iniciar = () => {
  if (MODO_CEL) {
    // celular/tablet: com conexão pedida nesta sessão usa o túnel aprovado; senão abre o portal
    if (codPar) {
      mostrarCel(true);
      q("#rc-codigo").value = codPar;
      return cmsg("Toque em “Parear e conectar” para ligar este celular ao computador.");
    }
    if (perguntar) return;
    if ((lerRem() || (pedeCel && !lerSemPc())) && lerPar()) return conectarCel(true);
    return entrarPortal();
  }
  if (!LOCAL && lerPar()) {
    // computador com um PC pareado (raro): oferece também operar o outro computador
    const b = document.createElement("button");
    b.textContent = "📱 Conectar ao computador pareado";
    b.style.cssText =
      "background:var(--conector-botao);color:var(--texto);border:1px solid var(--link);border-radius:8px;padding:10px 16px;font-weight:600;cursor:pointer;margin-top:10px";
    b.onclick = () => {
      ws_.manual = true;
      gravarRem(true);
      mostrarCel(false);
      conectarCel();
    };
    tela.querySelector("#par-andamento").after(b);
  }
  if (lerPersistente() || cred) document.body.appendChild(veu); // já autorizado: só o véu, e entra
  acionar(false);
};
if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", iniciar, { once: true });
else setTimeout(iniciar, 0);
})();
