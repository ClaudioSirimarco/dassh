/* DASSH Estúdio: dados na nuvem (Supabase). Modo opt-in: localStorage["dassh-modo-nuvem"] === "1".
   Sem service_role: só a chave publicável + o token do usuário (RLS decide o que ele vê). Escrita só por funções (estudio.*).
   Homologação por enquanto; trocar URL/CHAVE para produção quando a migração 0012/0013 for aplicada lá. */
const NUVEM = {
  url: "https://dmtcsbxfamrzszpccolz.supabase.co",
  chave: "sb_publishable_uFkxxNyV6WCKcyAsoZ5E7w_Dj1ive6J",
};
const SS = "dassh-nuvem-sessao", LS = "dassh-nuvem-refresh", PKCE = "dassh-nuvem-pkce";

const b64u = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const aleatorio = (n) => b64u(crypto.getRandomValues(new Uint8Array(n)));

function sessao() { try { return JSON.parse(sessionStorage.getItem(SS) || "null"); } catch { return null; } }
function guardar(t) {
  const s = { token: t.access_token, expira: Date.now() + (t.expires_in - 30) * 1000, email: t.user?.email || "" };
  sessionStorage.setItem(SS, JSON.stringify(s));
  if (t.refresh_token) localStorage.setItem(LS, t.refresh_token);
  return s;
}
async function auth(caminho, corpo) {
  const r = await fetch(`${NUVEM.url}/auth/v1/${caminho}`, { method: "POST", headers: { apikey: NUVEM.chave, "Content-Type": "application/json" }, body: JSON.stringify(corpo) });
  if (!r.ok) throw new Error("login na nuvem falhou (" + r.status + ")");
  return r.json();
}

/** Redireciona para o provedor (google | github) pelo Supabase, com PKCE. */
export async function entrar(provedor) {
  const verifier = aleatorio(48);
  const challenge = b64u(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier)));
  sessionStorage.setItem(PKCE, verifier);
  const redirect = location.origin + location.pathname;
  location.href = `${NUVEM.url}/auth/v1/authorize?` + new URLSearchParams({ provider: provedor, redirect_to: redirect, code_challenge: challenge, code_challenge_method: "s256" });
}
/** Link mágico por e-mail (o mesmo caminho do back-office). O e-mail não vai para a URL: só para a API. */
export async function entrarPorEmail(email) {
  const redirect = encodeURIComponent(location.origin + location.pathname);
  const r = await fetch(`${NUVEM.url}/auth/v1/otp?redirect_to=${redirect}`, { method: "POST", headers: { apikey: NUVEM.chave, "Content-Type": "application/json" }, body: JSON.stringify({ email, create_user: false }) });
  if (!r.ok) throw new Error("não consegui enviar o link (" + r.status + ")");
}
/** Chamar ao carregar a página: troca ?code=… (OAuth) ou #access_token=… (link por e-mail) pela sessão. Devolve true se acabou de entrar. */
export async function voltaDoLogin() {
  if (/access_token=/.test(location.hash)) {
    const h = new URLSearchParams(location.hash.replace(/^#\/?/, ""));
    history.replaceState(null, "", location.pathname + location.search);
    guardar({ access_token: h.get("access_token"), refresh_token: h.get("refresh_token"), expires_in: +h.get("expires_in") || 3600, user: {} });
    return true;
  }
  const q = new URLSearchParams(location.search), code = q.get("code"), verifier = sessionStorage.getItem(PKCE);
  if (!code || !verifier) return false;
  history.replaceState(null, "", location.pathname + location.hash); sessionStorage.removeItem(PKCE);
  guardar(await auth("token?grant_type=pkce", { auth_code: code, code_verifier: verifier }));
  return true;
}
export function sair() { sessionStorage.removeItem(SS); localStorage.removeItem(LS); }
export async function token() {
  let s = sessao();
  if (s && s.expira > Date.now()) return s.token;
  const rt = localStorage.getItem(LS); if (!rt) return null;
  try { return guardar(await auth("token?grant_type=refresh_token", { refresh_token: rt })).token; } catch { sair(); return null; }
}
export const logado = async () => !!(await token());

/** Lê uma tabela do schema estudio, paginando de 1000 em 1000. filtros: {coluna: "eq.valor"} (sintaxe PostgREST). */
export async function lerTabela(nome, filtros = {}, ordem = "") {
  const t = await token(); if (!t) { const e = new Error("entre com sua conta para ver os dados"); e.status = 401; throw e; }
  const saida = [];
  for (let ini = 0; ; ini += 1000) {
    const qs = new URLSearchParams({ select: "*", ...filtros }); if (ordem) qs.set("order", ordem);
    const r = await fetch(`${NUVEM.url}/rest/v1/${nome}?${qs}`, { headers: { apikey: NUVEM.chave, Authorization: "Bearer " + t, "Accept-Profile": "estudio", Range: `${ini}-${ini + 999}`, "Range-Unit": "items" } });
    if (r.status === 401 || r.status === 403) { const e = new Error("sem permissão no Estúdio da nuvem"); e.status = r.status; throw e; }
    if (!r.ok) { const e = new Error("a nuvem não respondeu (" + r.status + ")"); e.status = r.status; throw e; }
    const lote = await r.json(); saida.push(...lote);
    if (lote.length < 1000) return saida;
  }
}
/** Chama uma função de escrita estudio.<nome> (tarefa_criar, tarefa_atualizar, evento_registrar, preferencia_gravar, metricas_gravar). */
export async function chamar(funcao, args) {
  const t = await token(); if (!t) { const e = new Error("entre com sua conta"); e.status = 401; throw e; }
  const r = await fetch(`${NUVEM.url}/rest/v1/rpc/${funcao}`, { method: "POST", headers: { apikey: NUVEM.chave, Authorization: "Bearer " + t, "Content-Type": "application/json", "Content-Profile": "estudio" }, body: JSON.stringify(args) });
  if (!r.ok) { const e = new Error((await r.json().catch(() => ({}))).message || "falha na nuvem"); e.status = r.status; throw e; }
  return r.status === 204 ? null : r.json();
}

/** Mesmo formato de GET /api/eu: quem é a conta logada e o papel dela no Estúdio (tabela estudio.membros, por RLS). */
export async function eu() {
  const t = await token(); if (!t) { const e = new Error("entre com sua conta"); e.status = 401; throw e; }
  let email = ""; try { email = JSON.parse(atob(t.split(".")[1].replace(/-/g, "+").replace(/_/g, "/"))).email || ""; } catch { /* sem e-mail no token */ }
  const m = (await lerTabela("membros"))[0];
  if (!m || !m.ativo) { const e = new Error("esta conta não tem acesso ao Estúdio"); e.status = 403; throw e; }
  const prefs = {}; try { for (const p of await lerTabela("preferencias")) prefs[p.chave] = p.valor; } catch { /* sem preferências */ }
  return { usuario: email, nome: m.nome || email, papel: m.papel, preferencias: prefs, trocar_senha: false, canais: null, papeis: ["dono", "editor", "leitor"], isolado: !!m.isolado };
}
/** Mesmo formato de GET /api/canais; o que só o PC conhece (conexões, cortes, recursos) vem neutro. */
export async function canais() {
  const l = await lerTabela("canais", { ativo: "eq.true" }, "ordem.asc");
  return l.map((c) => ({ id: c.id, nome: c.nome, plataforma: c.plataforma, cor: c.cor, conta: c.conta, handle: c.handle, ordem: c.ordem,
    conexoes: {}, cortes_aguardando: 0, recursos: {}, na_nuvem: true }));
}

/* TODO (Copilot): metricas(cid) = porte de analise.analisar_canal / analisar_todos (D:\Claude\DasshEstudio\estudio\nucleo\analise.py)
   lendo met_snapshot, met_dia, met_video, met_recorte, met_dia_tipo. Ver docs/MIGRACAO-NUVEM-ESTUDIO.md. */
