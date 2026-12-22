/* DASSH Talent — manter conectado e desbloquear com Face ID / biometria.
   - Só o refresh token do Supabase é guardado, e sempre cifrado (AES-256-GCM) no IndexedDB deste aparelho. Nunca em localStorage.
   - Com biometria: passkey de plataforma criada aqui (userVerification obrigatória, rpId = este domínio). Se o navegador
     oferece a extensão PRF do WebAuthn, a chave da cifra sai do Face ID (PRF → HKDF) e não fica guardada em lugar nenhum.
     Sem PRF, a chave AES fica no IndexedDB como CryptoKey não extraível e o Face ID funciona como trava local.
   - Sem biometria ("manter conectado"): chave AES não extraível no IndexedDB.
   - Os tokens giram: cada token novo é cifrado de novo. Sair apaga tudo.
   - O Back-office (/backoffice/, mesma origem) usa esta MESMA sessão: recebe-a do app por passar()/receber() e mantém o
     token salvo em dia; atual() deixa cada aba renovar com o token mais novo (evita reuso de token já girado).
   Funções de cifra puras exportadas para teste em Node (webcrypto). */
(function (raiz, fabrica) {
  const api = fabrica();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else raiz.TalentUnlock = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const BANCO = 'dassh-talent-sessao', LOJA = 'acesso', CHAVE = 'atual', PASSAGEM = 'passagem';
  const INFO = 'dassh-talent:sessao:v1';
  const sutil = () => globalThis.crypto.subtle;
  const aleatorio = n => globalThis.crypto.getRandomValues(new Uint8Array(n));
  const enc = new TextEncoder(), dec = new TextDecoder();
  const aad = userId => enc.encode(INFO + ':' + userId);

  // ---------- cifra (puras) ----------
  async function cifrar(chave, obj, userId) {
    const iv = aleatorio(12);
    const ct = new Uint8Array(await sutil().encrypt({ name: 'AES-GCM', iv, additionalData: aad(userId) }, chave, enc.encode(JSON.stringify(obj))));
    return { iv, ct };
  }
  async function decifrar(chave, pacote, userId) {
    const claro = await sutil().decrypt({ name: 'AES-GCM', iv: pacote.iv, additionalData: aad(userId) }, chave, pacote.ct);
    return JSON.parse(dec.decode(claro));
  }
  async function chaveDePrf(saidaPrf, salHkdf) {
    const base = await sutil().importKey('raw', saidaPrf, 'HKDF', false, ['deriveKey']);
    return sutil().deriveKey({ name: 'HKDF', hash: 'SHA-256', salt: salHkdf, info: enc.encode(INFO) }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  }
  const chaveNova = () => sutil().generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);

  // ---------- IndexedDB ----------
  function banco() {
    return new Promise((ok, erro) => {
      const r = indexedDB.open(BANCO, 1);
      r.onupgradeneeded = () => r.result.createObjectStore(LOJA);
      r.onsuccess = () => ok(r.result); r.onerror = () => erro(r.error);
    });
  }
  async function loja(modo, fn) {
    const db = await banco();
    try {
      return await new Promise((ok, erro) => {
        const t = db.transaction(LOJA, modo), r = fn(t.objectStore(LOJA));
        t.oncomplete = () => ok(r && r.result); t.onerror = () => erro(t.error); t.onabort = () => erro(t.error);
      });
    } finally { db.close(); }
  }
  const ler = () => loja('readonly', s => s.get(CHAVE)).catch(() => null);
  const gravar = reg => loja('readwrite', s => s.put(reg, CHAVE));

  // ---------- WebAuthn ----------
  const b64url = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const deB64url = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)), c => c.charCodeAt(0));
  function nomeBiometria() {
    if (typeof navigator === 'undefined') return 'biometria';
    const ua = navigator.userAgent || '';
    if (/iPhone|iPad|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) return 'Face ID';
    if (/Macintosh/.test(ua)) return 'Touch ID';
    return 'biometria';
  }
  async function suporte() {
    try {
      return !!(globalThis.PublicKeyCredential && globalThis.isSecureContext &&
        await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable());
    } catch (_) { return false; }
  }
  function saidaPrf(cred) {
    const r = cred && cred.getClientExtensionResults ? cred.getClientExtensionResults() : {};
    const first = r && r.prf && r.prf.results && r.prf.results.first;
    return { ativo: !!(r && r.prf && (r.prf.enabled || first)), first: first ? new Uint8Array(first) : null };
  }
  async function pedirBiometria(credId, salPrf) {
    const cred = await navigator.credentials.get({ publicKey: {
      challenge: aleatorio(32), rpId: location.hostname, timeout: 60000, userVerification: 'required',
      allowCredentials: [{ type: 'public-key', id: deB64url(credId), transports: ['internal', 'hybrid'] }],
      extensions: salPrf ? { prf: { eval: { first: salPrf } } } : undefined
    } });
    if (!cred) throw Object.assign(new Error('Verificação cancelada.'), { name: 'NotAllowedError' });
    return cred;
  }

  // ---------- API ----------
  let memoria = null;   // { userId, chave } da sessão aberta: para cifrar de novo os tokens que giram
  async function estado() {
    const r = await ler();
    return r && r.v === 1 ? { modo: r.modo, userId: r.userId, email: r.email || '', metodo: r.metodo || '' } : null;
  }
  // Manter conectado sem biometria.
  async function guardar({ userId, refreshToken, email, metodo }) {
    if (!userId || !refreshToken) throw Error('Sessão incompleta.');
    const chave = await chaveNova();
    const p = await cifrar(chave, { refresh_token: refreshToken }, userId);
    await gravar({ v: 1, modo: 'aparelho', userId, email: email || '', metodo: metodo || '', chave, iv: p.iv, ct: p.ct, atualizado: Date.now() });
    memoria = { userId, chave };
    return 'aparelho';
  }
  // Precisa de um toque do usuário (gesto) antes: o navegador exige para criar a passkey.
  async function ativarBiometria({ userId, refreshToken, email, metodo }) {
    if (!userId || !refreshToken) throw Error('Sessão incompleta.');
    if (!await suporte()) throw Error(nomeBiometria() + ' indisponível neste aparelho.');
    const salPrf = aleatorio(32), salHkdf = aleatorio(32);
    const cred = await navigator.credentials.create({ publicKey: {
      rp: { id: location.hostname, name: 'DASSH Talent' },
      user: { id: aleatorio(16), name: email || 'DASSH Talent', displayName: (email || 'DASSH Talent') + ' · este aparelho' },
      challenge: aleatorio(32), timeout: 60000, attestation: 'none',
      pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
      authenticatorSelection: { authenticatorAttachment: 'platform', residentKey: 'preferred', userVerification: 'required' },
      extensions: { prf: { eval: { first: salPrf } } }
    } });
    if (!cred) throw Error('Cadastro cancelado.');
    const credId = b64url(cred.rawId);
    let { ativo, first } = saidaPrf(cred);
    // Alguns navegadores só calculam o PRF numa verificação (segundo toque); outros já na criação.
    if (ativo && !first) { try { first = saidaPrf(await pedirBiometria(credId, salPrf)).first; } catch (e) { if (e.name === 'NotAllowedError') throw e; } }
    let chave, modo;
    if (first) { chave = await chaveDePrf(first, salHkdf); modo = 'prf'; }
    else { chave = await chaveNova(); modo = 'trava'; }
    const p = await cifrar(chave, { refresh_token: refreshToken }, userId);
    await gravar({ v: 1, modo, userId, email: email || '', metodo: metodo || '', credId, salPrf: modo === 'prf' ? salPrf : null, salHkdf: modo === 'prf' ? salHkdf : null,
      chave: modo === 'trava' ? chave : null, iv: p.iv, ct: p.ct, atualizado: Date.now() });
    memoria = { userId, chave };
    return modo;
  }
  // Pede a biometria (se houver), decifra e devolve o refresh token guardado.
  async function desbloquear() {
    const r = await ler();
    if (!r || r.v !== 1) throw Error('Nenhum acesso salvo neste aparelho.');
    let chave;
    if (r.modo === 'prf') {
      const cred = await pedirBiometria(r.credId, r.salPrf);
      const { first } = saidaPrf(cred);
      if (!first) throw Error('Este navegador não devolveu a chave do ' + nomeBiometria() + '.');
      chave = await chaveDePrf(first, r.salHkdf);
    } else if (r.modo === 'trava') { await pedirBiometria(r.credId, null); chave = r.chave; }
    else chave = r.chave;
    const claro = await decifrar(chave, { iv: r.iv, ct: r.ct }, r.userId);
    memoria = { userId: r.userId, chave };
    return { refreshToken: claro.refresh_token, userId: r.userId, email: r.email, metodo: r.metodo, modo: r.modo };
  }
  // Chave do acesso salvo sem pedir biometria: a da sessão aberta nesta aba ou, sem ela, a guardada no aparelho
  // (modos "aparelho" e "trava"). No modo Face ID (prf) a chave só existe depois do desbloqueio.
  const chaveDe = (r, userId) => memoria && memoria.userId === userId ? memoria.chave : (r && r.chave) || null;
  // Tokens giram a cada renovação: cifra o novo com a mesma chave.
  async function regravar(userId, refreshToken) {
    if (!userId || !refreshToken) return false;
    const r = await ler();
    if (!r || r.v !== 1 || r.userId !== userId) return false;
    const chave = chaveDe(r, userId);
    if (!chave) return false;
    const p = await cifrar(chave, { refresh_token: refreshToken }, userId);
    await gravar({ ...r, iv: p.iv, ct: p.ct, atualizado: Date.now() });
    return true;
  }
  // O token mais novo guardado no aparelho (outra aba do app ou o Back-office pode ter girado o token).
  // Só para quem JÁ tem uma sessão aberta desta conta; não pede biometria. Sem acesso salvo, devolve null.
  async function atual(userId) {
    const r = await ler();
    if (!r || r.v !== 1 || r.userId !== userId) return null;
    const chave = chaveDe(r, userId);
    if (!chave) return null;
    try { return (await decifrar(chave, { iv: r.iv, ct: r.ct }, userId)).refresh_token || null; } catch (_) { return null; }
  }
  // Passagem app → Back-office (mesma origem, mesma aba): a sessão vai cifrada no IndexedDB por poucos segundos e é
  // apagada na leitura. Nunca vai para a URL, localStorage ou sessionStorage. A chave do acesso salvo vai junto
  // (CryptoKey não extraível) para o Back-office continuar cifrando os tokens que giram.
  async function passar({ userId, email, accessToken, refreshToken, expira }) {
    if (!userId || !accessToken || !refreshToken) throw Error('Sessão incompleta.');
    const chave = await chaveNova();
    const p = await cifrar(chave, { access_token: accessToken, refresh_token: refreshToken, expira: Number(expira) || 0 }, userId);
    await loja('readwrite', s => s.put({ v: 1, em: Date.now(), userId, email: email || '', chave, iv: p.iv, ct: p.ct,
      chaveAcesso: memoria && memoria.userId === userId ? memoria.chave : null }, PASSAGEM));
  }
  async function receber(validadeMs = 60000) {
    let r = null;
    try { r = await loja('readonly', s => s.get(PASSAGEM)); } catch (_) {}
    try { await loja('readwrite', s => s.delete(PASSAGEM)); } catch (_) {}
    const idade = r ? Date.now() - Number(r.em) : Infinity;
    if (!r || r.v !== 1 || !(idade >= -5000 && idade <= validadeMs)) return null;
    let claro;
    try { claro = await decifrar(r.chave, { iv: r.iv, ct: r.ct }, r.userId); } catch (_) { return null; }
    if (r.chaveAcesso) memoria = { userId: r.userId, chave: r.chaveAcesso };
    return { userId: r.userId, email: r.email || '', accessToken: claro.access_token, refreshToken: claro.refresh_token, expira: Number(claro.expira) || 0 };
  }
  async function apagar() {
    const r = await ler();
    memoria = null;
    if (r && r.credId && globalThis.PublicKeyCredential && PublicKeyCredential.signalUnknownCredential) {
      try { await PublicKeyCredential.signalUnknownCredential({ rpId: location.hostname, credentialId: r.credId }); } catch (_) {}
    }
    try { await loja('readwrite', s => s.delete(CHAVE)); } catch (_) {}
  }
  return Object.freeze({ cifrar, decifrar, chaveDePrf, suporte, nomeBiometria, estado, guardar, ativarBiometria, desbloquear, regravar, atual, passar, receber, apagar });
});
