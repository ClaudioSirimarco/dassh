/* DASSH Talent — app web do assinante (celular primeiro).
   Lê o retrato cifrado publicado pelo agente local (repositório dassh-talent-dados) e abre só neste aparelho.
   A senha deriva a chave (PBKDF2-SHA256) e o AES-256-GCM decifra no navegador.
   Segurança (mesmas regras da auditoria do DASSH Code):
   - a senha NUNCA é guardada; "manter conectado" guarda só a chave derivada como CryptoKey NÃO extraível no IndexedDB;
   - tudo que vem dos dados entra na tela por esc() (sem HTML cru), links só http(s), CSP fechada no index.html. */
(() => {
  'use strict';
  const DADOS = 'https://claudiosirimarco.github.io/dassh-talent-dados/painel.enc.json';
  const STATUS = 'https://claudiosirimarco.github.io/dassh-talent-dados/status.json';
  const MODO_LS = 'dassh-talent:modo';
  const ULTIMO_LS = 'dassh-talent:ultimo';
  const DICA_LS = 'dassh-talent:dica-instalar';
  const $ = (s, r = document) => r.querySelector(s);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const linkSeguro = u => /^https?:\/\//i.test(u || '') ? u : '';
  const raiz = $('#raiz');
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const instalado = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  // A escolha explícita prevalece; a preferência só guarda o layout, nunca dados pessoais.
  function modoInicial(){const v=new URLSearchParams(location.search).get('view');if(v==='app'||v==='portal')return v;if(instalado())return 'app';try{const x=sessionStorage.getItem('talent:view');if(x==='app'||x==='portal')return x;}catch(_){}return matchMedia('(max-width:760px)').matches?'app':'portal';}
  let visualMode=modoInicial(),mobilePage=0,mobileQuery='',mobileFilter='todas';
  const modoApp=()=>visualMode==='app';
  function salvarModo(){try{sessionStorage.setItem('talent:view',visualMode);}catch(_){}}
  salvarModo();
  function mudarModo(){
    if(perfilVisivel&&!window.TalentProfile.canLeave())return;
    visualMode=modoApp()?'portal':'app';salvarModo();
    const url=new URL(location.href);url.searchParams.set('view',visualMode);url.hash='#inicio';history.replaceState(null,'',url);
    if(matchVisivel)sairMatch();if(perfilVisivel)sairPerfil();
    montar();if(modoApp())aplicarTelaApp('#inicio');else scrollTo(0,0);
  }
  function telaApp(hash){return ({'#fazer':'fazer','#cands':'cands','#operacao':'cands','#ativ-sec':'cands','#match':'match','#perfil':'perfil'})[hash]||'inicio';}
  function aplicarTelaApp(hash,reset=true){
    if(!modoApp())return;
    const page=telaApp(hash);document.body.dataset.appPage=page;
    raiz.querySelectorAll('.abas a').forEach(a=>a.dataset.s===page?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current'));
    if(reset){const main=$('#conteudo');if(main)main.scrollTop=0;}
  }
  function irApp(hash){if(location.hash!==hash)history.pushState(null,'',location.pathname+location.search+hash);navegarHash();}
  function abrirListaApp(filter){
    mobileFilter=filter;
    mobileQuery='';
    $('#app-cands-search').value='';
    mobilePage=0;
    pintarCandidaturasApp();
    irApp('#cands');
  }
  function cartaoApp(r){
    const enviada=r.classe==='enviada',descartada=r.classe==='descartada';
    const meta=[r.portal,enviada?(r.data_inscricao?'Inscrição em '+horaBrasilia(r.data_inscricao):'Data da inscrição não informada'):descartada?'Descartada sem inscrição':'Ainda sem inscrição'];
    const ids=[r.id_vaga?'Vaga '+r.id_vaga:'',r.id_candidatura?'Inscrição '+r.id_candidatura:''];
    const url=linkSeguro(r.link);
    return '<article class="mobile-job"><div class="mobile-job-top"><b>'+esc(r.empresa||'Empresa não informada')+
      '</b><span class="tag '+tagClasse(r)+'">'+esc(r.rotulo)+'</span></div>'+
      '<h3>'+esc(r.vaga||'Vaga não informada')+'</h3><p class="faint small">'+esc(meta.filter(Boolean).join(' · '))+'</p>'+
      (ids.some(Boolean)?'<details class="small faint"><summary>Identificadores</summary>'+esc(ids.filter(Boolean).join(' · '))+'</details>':'')+
      (url?'<a class="btn peq" href="'+esc(url)+'" target="_blank" rel="noopener noreferrer">'+(enviada?'Ver processo':'Ver vaga')+'</a>':'')+'</article>';
  }
  function pintarCandidaturasApp(){
    const host=$('#app-cands-list'),pager=$('#app-cands-pager'),total=$('#app-cands-count');
    if(!host||!pager||!total)return;
    const select=$('#app-filter');
    const n=numeros();
    select.disabled=!n;
    if(!n){
      select.replaceChildren();
      host.innerHTML='<p class="faint">'+esc(cloudError||'Entre com sua conta para ver as candidaturas.')+'</p>';
      total.textContent='';pager.replaceChildren();return;
    }
    select.replaceChildren(...FILTROS.map(f=>new Option(f.titulo+' ('+n[f.conta]+')',f.id)));
    if(!FILTROS.some(f=>f.id===mobileFilter))mobileFilter='todas';
    select.value=mobileFilter;
    const rows=filtrarVagas(mobileFilter,mobileQuery);
    const size=5,pages=Math.max(1,Math.ceil(rows.length/size));
    mobilePage=Math.min(Math.max(0,mobilePage),pages-1);
    total.textContent=(cloudError||'Atualizado às '+formatTime(cloudAt))+' · '+rows.length+(rows.length===1?' vaga':' vagas');
    host.innerHTML=rows.slice(mobilePage*size,(mobilePage+1)*size).map(cartaoApp).join('')||'<div class="vazio">Nenhuma vaga neste filtro.</div>';
    pager.replaceChildren();
    if(pages<=1)return;
    pager.innerHTML='<button class="btn peq" type="button">Anterior</button><span>Página '+(mobilePage+1)+' de '+pages+'</span><button class="btn peq" type="button">Próxima</button>';
    pager.querySelectorAll('button').forEach((button,i)=>{
      button.disabled=i?mobilePage===pages-1:mobilePage===0;
      button.onclick=()=>{mobilePage+=i?1:-1;pintarCandidaturasApp();$('#conteudo').scrollTop=0;};
    });
  }
  let env = null, dados = null, publicado = null, chave = null, filtro = 'todas', busca = '', limite = 40;

  // ---------- batida do coração: todas as animações contínuas na mesma fase ----------
  function sincronizar() {
    if (!document.getAnimations) return;
    const p = 1600, agora = document.timeline.currentTime || 0, base = Math.floor(agora / p) * p;
    document.getAnimations().forEach(a => { try { a.startTime = base; } catch (_) {} });
  }
  function toast(t) { const el = $('#toast'); el.textContent = t; el.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove('on'), 2600); }
  function veu(on) {
    let v = $('#veu');
    if (on) {
      if (!v) { v = document.createElement('div'); v.id = 'veu'; v.className = 'veu'; v.innerHTML = '<img class="pulsa" src="../marca/simbolo.svg" alt=""><span>Abrindo com segurança…</span>'; document.body.append(v); }
      v.classList.remove('sai'); sincronizar();
    } else if (v) { v.classList.add('sai'); setTimeout(() => {if(v.classList.contains('sai'))v.remove();}, 340); }
  }

  // ---------- cofre do aparelho: CryptoKey não extraível no IndexedDB ----------
  function idb() {
    return new Promise((ok, erro) => {
      const r = indexedDB.open('dassh-talent', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('chaves');
      r.onsuccess = () => ok(r.result); r.onerror = () => erro(r.error);
    });
  }
  async function cofre(op, valor) {
    try {
      const db = await idb();
      return await new Promise((ok, erro) => {
        const st = db.transaction('chaves', op === 'ler' ? 'readonly' : 'readwrite').objectStore('chaves');
        const r = op === 'ler' ? st.get('k') : op === 'gravar' ? st.put(valor, 'k') : st.delete('k');
        r.onsuccess = () => ok(r.result || null); r.onerror = () => erro(r.error);
      });
    } catch (_) { return null; }   // navegação privada sem IndexedDB: só não lembra
  }

  // ---------- cripto ----------
  const b64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  async function derivar(senha, e) {
    const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(senha), 'PBKDF2', false, ['deriveKey']);
    return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: b64(e.sal), iterations: e.iter }, base, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
  }
  async function abrir(e, k) {
    const bruto = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b64(e.iv), additionalData: new TextEncoder().encode(e.aad) }, k, b64(e.dados));
    const txt = await new Response(new Blob([bruto]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
    return JSON.parse(txt);
  }
  async function baixar() {
    const r = await fetch(DADOS + '?t=' + Date.now(), { cache: 'no-store' });
    if (!r.ok) throw new Error('O arquivo de dados não respondeu (' + r.status + ').');
    return r.json();
  }

  // ---------- tempo ----------
  function haQuanto(iso) {
    if (!iso) return '';
    const m = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
    if (m < 1) return 'agora'; if (m < 60) return `há ${m} min`;
    const h = Math.round(m / 60); if (h < 36) return `há ${h} h`;
    return `há ${Math.round(h / 24)} dias`;
  }
  const dataCurta = iso => { if (!iso) return ''; const d = new Date(iso); return d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }) + ' ' + d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }); };

  // ---------- conta DASSH (a mesma do DASSH Code): Google, GitHub ou e-mail e senha ----------
  // O login devolve a chave do painel guardada na tabela talent_acesso (RLS: cada conta só lê a própria linha).
  // Sessão da conta compartilhada pelas abas apenas em memória; sem persistir tokens. A chave não extraível continua no cofre.
  const NUVEM = 'https://hxrdhetvrejiyrfdcfjo.supabase.co', NUVEM_CHAVE = 'sb_publishable_v8iFSJ-BblooLQidj2XXyw_iQ63m5GR';
  const K_PKCE = 'dassh-talent:pkce', METODO_LS = 'dassh-talent:metodo';
  const NOME_METODO = { google: 'Google', github: 'GitHub', email: 'e-mail', chave: 'chave de acesso' };
  const LOGO = {
    google: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#4285F4" d="M23 12.3c0-.8-.1-1.6-.2-2.3H12v4.4h6.2a5.3 5.3 0 0 1-2.3 3.5v2.9h3.7c2.2-2 3.4-5 3.4-8.5z"/><path fill="#34A853" d="M12 23.5c3.1 0 5.7-1 7.6-2.8l-3.7-2.9c-1 .7-2.4 1.1-3.9 1.1-3 0-5.5-2-6.4-4.7H1.8v3A11.5 11.5 0 0 0 12 23.5z"/><path fill="#FBBC05" d="M5.6 14.2a6.9 6.9 0 0 1 0-4.4v-3H1.8a11.5 11.5 0 0 0 0 10.4z"/><path fill="#EA4335" d="M12 4.6c1.7 0 3.2.6 4.4 1.7l3.3-3.3A11.5 11.5 0 0 0 1.8 6.8l3.8 3C6.5 6.6 9 4.6 12 4.6z"/></svg>',
    github: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 .5a11.5 11.5 0 0 0-3.6 22.4c.6.1.8-.3.8-.6v-2c-3.2.7-3.9-1.5-3.9-1.5-.5-1.3-1.3-1.7-1.3-1.7-1-.7.1-.7.1-.7 1.2.1 1.8 1.2 1.8 1.2 1 1.8 2.7 1.3 3.4 1 .1-.8.4-1.3.7-1.6-2.6-.3-5.3-1.3-5.3-5.7 0-1.3.5-2.3 1.2-3.1-.1-.3-.5-1.5.1-3.1 0 0 1-.3 3.2 1.2a11 11 0 0 1 5.8 0c2.2-1.5 3.2-1.2 3.2-1.2.6 1.6.2 2.8.1 3.1.8.8 1.2 1.8 1.2 3.1 0 4.4-2.7 5.4-5.3 5.7.4.4.8 1.1.8 2.2v3.3c0 .3.2.7.8.6A11.5 11.5 0 0 0 12 .5z"/></svg>',
  };
  const TRADUZ = [['invalid login', 'E-mail ou senha incorretos.'], ['email not confirmed', 'Confirme o e-mail antes de entrar.'], ['rate limit', 'Muitas tentativas. Aguarde um pouco.'], ['user not found', 'Conta não encontrada.']];
  async function nuvem(metodo, caminho, corpo, token, extra = {}, onHeaders) {
    let r;
    try {
      r = await fetch(NUVEM + caminho, { method: metodo, cache: 'no-store', body: corpo === undefined ? undefined : JSON.stringify(corpo),
        headers: { apikey: NUVEM_CHAVE, 'Content-Type': 'application/json', Authorization: 'Bearer ' + (token || NUVEM_CHAVE), ...extra } });
    } catch (_) { throw new Error('Sem conexão com o servidor de contas. Tente de novo.'); }
    const tx = await r.text(); let d = null; try { d = tx ? JSON.parse(tx) : null; } catch (_) {}
    if (!r.ok) {
      const m = String((d && (d.error_description || d.msg || d.message || d.error)) || '').toLowerCase();
      const e = new Error((TRADUZ.find(([k]) => m.includes(k)) || [, 'O servidor de contas recusou (' + r.status + ').'])[1]); e.status = r.status; throw e;
    }
    if(onHeaders)onHeaders(r.headers);
    return d;
  }
  const b64url = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  let loginBusy=false;
  async function irProvedor(prov) {
    if(loginBusy)return;loginBusy=true;
    const v = b64url(crypto.getRandomValues(new Uint8Array(48)));
    const c = b64url(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(v)));
    sessionStorage.setItem(K_PKCE, JSON.stringify({ v, prov, lembrar: $('#lembrar')?.checked !== false }));
    veu(true);
    location.href = NUVEM + '/auth/v1/authorize?' + new URLSearchParams({ provider: prov, redirect_to: location.origin + location.pathname, code_challenge: c, code_challenge_method: 's256' });
  }
  async function voltaDoProvedor() {   // ?code=… (PKCE) ou ?error=…: troca o código pela sessão e limpa a barra de endereços
    const q = new URLSearchParams(location.search), code = q.get('code'), err = q.get('error_description') || q.get('error');
    if (!code && !err) return null;
    history.replaceState(null, '', location.pathname);
    let pk = null; try { pk = JSON.parse(sessionStorage.getItem(K_PKCE) || 'null'); } catch (_) {} sessionStorage.removeItem(K_PKCE);
    if (err || !pk) return { erro: err ? 'Login não concluído: ' + err : 'Login não concluído. Tente de novo.' };
    try { return { sessao: await nuvem('POST', '/auth/v1/token?grant_type=pkce', { auth_code: code, code_verifier: pk.v }), metodo: pk.prov, lembrar: pk.lembrar }; }
    catch (e) { return { erro: e.message }; }
  }
  // Fonte única: a lista é talent_vagas (uma linha por vaga) e os números são talent_vagas_resumo.
  // Nenhuma tela conta outra tabela. Se a lista e o resumo não baterem (leitura no meio de uma gravação), lê de novo.
  let cloudVagas = null, cloudResumo = null, cloudError = '', cloudAt = '', cloudOwner=null, opsNeedsPaint=false;
  async function lerTodasVagas(s){
    const vs=[],size=1000;
    for(;;){
      const part=await nuvem('GET','/rest/v1/talent_vagas?select=chave,plataforma,empresa,vaga,id_vaga,id_candidatura,status,classe,data_inscricao,link,origens,atualizada_em&order=chave.asc&limit='+size+'&offset='+vs.length,undefined,s.access_token);
      if(!Array.isArray(part))throw Error('Resposta inválida');
      vs.push(...part);if(part.length<size)return vs;
    }
  }
  async function lerVagas(s,carregarOperacao=true) {
    if(contaSessao!==s)return false;
    if(cloudOwner!==s){cloudVagas=null;cloudResumo=null;cloudAt='';cloudError='';cloudOwner=s;visaoCache=undefined;}
    let ok=false;
    try {
      let vs=null,resumo=null;
      for(let tentativa=0;tentativa<2;tentativa++){
        const [lista,r]=await Promise.all([lerTodasVagas(s),
          nuvem('GET','/rest/v1/talent_vagas_resumo?select=total,enviadas,descartadas,em_aberto,enviadas_hoje',undefined,s.access_token)]);
        if(contaSessao!==s)return false;
        vs=lista;resumo=resumoDaFonte(r);
        if(Numeros.confere(Numeros.contar(vs,diaBrasilia(new Date()),diaBrasilia),resumo))break;
      }
      if(JSON.stringify(vs)!==JSON.stringify(cloudVagas))opsNeedsPaint=true;
      cloudVagas=vs;cloudResumo=resumo;visaoCache=undefined;cloudAt=new Date().toISOString();cloudError='';ok=true;
    }catch(_){if(contaSessao!==s)return false;cloudError='Não foi possível atualizar agora. Mostrando a última consulta.';}
    if(carregarOperacao&&contaSessao===s){try{await window.TalentOps.load(s,nuvem);opsNeedsPaint=true;}catch(_){if(contaSessao===s){window.TalentOps.clear();opsNeedsPaint=true;}}}
    return ok&&contaSessao===s;
  }
  function resumoDaFonte(r){
    const x=Array.isArray(r)?(r[0]||{}):null;
    if(!x)throw Error('Resumo inválido');
    return {total:Number(x.total)||0,enviada:Number(x.enviadas)||0,descartada:Number(x.descartadas)||0,em_aberto:Number(x.em_aberto)||0,hoje:Number(x.enviadas_hoje)||0};
  }
  const diaBrasilia=v=>{if(!v)return '';if(/^\d{4}-\d{2}-\d{2}$/.test(String(v)))return String(v);const d=new Date(v);return Number.isFinite(d.getTime())?new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'}).format(d):'';};
  const horaBrasilia=v=>{if(!v)return 'Data não confirmada';if(/^\d{4}-\d{2}-\d{2}$/.test(String(v)))return String(v).split('-').reverse().join('/');const d=new Date(v);return Number.isFinite(d.getTime())?d.toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo'}):String(v);};
  const chevron='<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="m9 5 7 7-7 7"/></svg>';
  const formatTime=value=>new Date(value).toLocaleTimeString('pt-BR',{timeZone:'America/Sao_Paulo',hour:'2-digit',minute:'2-digit'});
  function resumoApp(){
    const n=numeros(),count=n?n.hoje:undefined;
    const stamp=cloudError?'Falha ao atualizar':cloudAt?'Atualizado às '+formatTime(cloudAt):'';
    return '<button class="today-row" type="button" data-open="today">'+
      '<svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M21 3 3 10l8 3 3 8zM11 13 21 3"/></svg>'+
      '<span>'+(count==null?(contaSessao?'Tentar novamente':'Entrar para ver as inscrições'):
        '<b>'+count+'</b> '+(count===1?'inscrição hoje':'inscrições hoje'))+'</span>'+chevron+'</button>'+
      (stamp?'<div class="sync-time" role="status">'+esc(stamp)+(cloudError&&cloudAt?' · Números das '+formatTime(cloudAt):'')+'</div>':'');
  }
  function ultimasInscricoes(qtd){
    return visaoVagas().rows.filter(r=>r.classe==='enviada').sort(porInscricao).slice(0,qtd);
  }
  function listaApp(){
    if(!cloudVagas)return '<p class="small faint">'+(contaSessao?'Não foi possível carregar as candidaturas.':'Entre com sua conta para acompanhar as candidaturas.')+'</p>';
    const today=diaBrasilia(new Date());
    const latest=ultimasInscricoes(4);
    if(!latest.length)return '<p class="small faint">Suas inscrições aparecerão aqui assim que forem enviadas.</p>';
    return latest.map(r=>{
      const company=r.empresa||'Empresa não informada',date=diaBrasilia(r.data_inscricao);
      const when=!date?'Data não informada':date===today?('Hoje às '+formatTime(r.data_inscricao)):date.split('-').reverse().join('/');
      const url=linkSeguro(r.link);
      const badge=r.status==='enviada_e_encerrada'?'Encerrada':'Enviada';
      const body='<span class="company-mark" aria-hidden="true">'+esc(Array.from(company.trim())[0]?.toUpperCase()||'•')+'</span>'+
        '<span class="job-copy"><b>'+esc(company)+'</b><span>'+esc(r.vaga||'Vaga não informada')+'</span>'+
        '<small><span class="'+(badge==='Encerrada'?'closed':'sent')+'">'+badge+'</span> · '+esc(when)+'</small></span>';
      return url?'<a class="recent-job" href="'+esc(url)+'" target="_blank" rel="noopener noreferrer">'+body+chevron+'</a>':'<div class="recent-job">'+body+'</div>';
    }).join('');
  }
  function homeApp(n){
    const v=k=>n?n[k]:'—';
    return `<div id="inicio" data-app-screen="inicio">
      <div class="home-title"><h1>Minhas candidaturas</h1>
      <button id="atualizar-vivo" type="button" aria-label="Atualizar candidaturas"><svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M20 11a8 8 0 1 0-2 6M20 5v6h-6"/></svg></button></div>
      <p class="home-sub" data-resumo-linha>${esc(linhaResumo(n))}</p>
      <section class="home-stats">
        <div class="home-values">
          <button type="button" id="all-history"><strong data-total-vagas="total">${v('total')}</strong>Vagas ${chevron}</button>
          <button type="button" id="sent-history"><strong data-total-vagas="enviada">${v('enviada')}</strong>Inscrições ${chevron}</button>
        </div>
        <div id="resumo-vivo">${resumoApp()}</div>
      </section>
      <button type="button" id="app-open-tasks" class="tasks-row" hidden>
        <span id="app-pending-count"></span><span id="app-pending-text"></span>${chevron}
      </button>
      <section class="recent"><div class="recent-title"><h2>Últimas inscrições</h2><button id="ver-envios" type="button">Ver todos ${chevron}</button></div>
        <div id="lista-viva">${listaApp()}</div>
      </section>
    </div>`;
  }
  function resumoVivo(){
    if(modoApp())return resumoApp();
    const n=numeros(),v=k=>n?n[k]:'—';
    const cards='<div class="kpis">'+
      '<div class="kpi top"><b data-total-vagas="enviada">'+v('enviada')+'</b><span>Inscrições</span><small>Todas as enviadas</small></div>'+
      '<div class="kpi"><b data-total-vagas="hoje">'+v('hoje')+'</b><span>Inscrições de hoje</span><small>Horário de Brasília</small></div></div>';
    if(!n)return cards+'<p class="faint small">'+esc(cloudError||'Entre com sua conta para ver as candidaturas.')+'</p>';
    return cards+'<p class="small" data-resumo-linha>'+esc(linhaResumo(n))+'</p>'+
      (cloudError?'<p role="status" class="small">'+esc(cloudError)+'</p>':'')+
      '<p class="faint small">Última consulta em '+esc(horaBrasilia(cloudAt))+' (Brasília).</p>';
  }
  function listaViva(){
    if(modoApp())return listaApp();
    if(!cloudVagas)return '<p class="faint">Inscrições ainda não consultadas.</p>';
    return '<div class="proc">'+(ultimasInscricoes(8).map(r=>{const url=linkSeguro(r.link);return '<div class="pr"><div><b>'+esc(r.empresa)+'</b><div class="faint">'+esc(r.vaga)+'</div><div class="faint">Inscrição: '+esc(horaBrasilia(r.data_inscricao))+' · '+esc(r.id_candidatura||'ID não informado')+'</div></div><div><span class="tag '+tagClasse(r)+'">'+esc(r.rotulo)+'</span>'+(url?'<div><a class="linkbtn" target="_blank" rel="noopener noreferrer" href="'+esc(url)+'">Ver processo</a></div>':'')+'</div></div>';}).join('')||'<p class="faint">Nenhuma inscrição ainda.</p>')+'</div>';
  }
  function pintarNuvem(){
    const live=$('#resumo-vivo'),list=$('#lista-viva');
    if(live){
      const focused=live.contains(document.activeElement);
      live.innerHTML=resumoVivo();
      if(focused)live.querySelector('button,summary')?.focus({preventScroll:true});
    }
    if(list&&!list.contains(document.activeElement))list.innerHTML=listaViva();
    const op=$('#operacao');
    if(op&&opsNeedsPaint&&!op.contains(document.activeElement)){window.TalentOps.mount(op,cloudVagas,atualizarNuvem,entrarMatch);opsNeedsPaint=false;}
    pintarNumeros();
    if($('#lista')&&!$('#lista').contains(document.activeElement))pintarLista();
    if(modoApp()&&!$('#app-cands-list details[open]')&&!$('#app-cands-list')?.contains(document.activeElement))pintarCandidaturasApp();
    if($('#barras'))pintarFund();
    atualizarContador();
    selo();
  }
  const MATCH_INTENT = 'dassh-talent:match-intent';
  let contaSessao=null, matchVisivel=false, perfilVisivel=false, cloudLoading=false, abasObserver=null;
  function sessaoValida(s=contaSessao){return !!s?.access_token && Date.now()<s.expira;}
  let renovacao=null,mfaOperacao=null;
  function finalizarSessaoConta(s) {
    const expira=Number(s.expires_at)>0?Number(s.expires_at)*1000:Date.now()+Math.max(0,Number(s.expires_in)||0)*1000;
    if(!s.access_token||!s.user?.id||expira<=Date.now())throw Error('Sessão inválida. Entre novamente.');
    contaSessao={access_token:s.access_token,refresh_token:s.refresh_token||null,expira,user_id:s.user.id};
    const ativa=contaSessao;ativa.verificarTotp=(factor,code)=>verificarTotp(ativa,factor,code);
    matchVisivel=false;perfilVisivel=false;document.body.classList.remove('tm-mode');
  }
  // Refresh token somente em memória, nunca em localStorage, IndexedDB ou URL.
  async function renovarSessao(){
    const s=contaSessao;if(!s)return false;
    if(mfaOperacao?.sessao===s)return sessaoValida(s);
    if(s.expira-Date.now()>120000)return true;
    if(!s.refresh_token)return sessaoValida(s);
    if(renovacao?.sessao===s)return renovacao.promise;
    const promise=(async()=>{
      try{
        const novo=await nuvem('POST','/auth/v1/token?grant_type=refresh_token',{refresh_token:s.refresh_token});
        if(contaSessao!==s||novo?.user?.id!==s.user_id||!novo.access_token||!novo.refresh_token)return false;
        const expira=Number(novo.expires_at)>0?Number(novo.expires_at)*1000:Date.now()+Math.max(0,Number(novo.expires_in)||0)*1000;
        if(expira<=Date.now())return false;
        s.access_token=novo.access_token;s.refresh_token=novo.refresh_token;s.expira=expira;return true;
      }catch(e){return contaSessao===s&&sessaoValida(s);}
    })();
    renovacao={sessao:s,promise};
    try{return await promise;}finally{if(renovacao?.promise===promise)renovacao=null;}
  }
  async function verificarTotp(s,factor,code){
    if(contaSessao!==s||mfaOperacao||!/^[0-9a-f-]{36}$/i.test(factor)||!/^\d{6}$/.test(code))throw Error('Verificação indisponível.');
    if(!await renovarSessao()||contaSessao!==s||mfaOperacao)throw Error('Sessão indisponível.');
    const marker={sessao:s};mfaOperacao=marker;
    try{
      if(renovacao?.sessao===s)await renovacao.promise;
      if(contaSessao!==s)throw Error('Sessão encerrada.');
      const path='/auth/v1/factors/'+encodeURIComponent(factor),token=s.access_token;
      const challenge=await nuvem('POST',path+'/challenge',{},token);
      if(!challenge?.id||contaSessao!==s)throw Error('Verificação indisponível.');
      const novo=await nuvem('POST',path+'/verify',{challenge_id:challenge.id,code},token);
      if(!novo?.access_token||!novo.refresh_token)throw Error('Resposta inválida.');
      if(contaSessao!==s){await sairDaNuvem(novo);throw Error('Sessão encerrada.');}
      const u=await nuvem('GET','/auth/v1/user',undefined,novo.access_token);
      if(contaSessao!==s){await sairDaNuvem(novo);throw Error('Sessão encerrada.');}
      if(u?.id!==s.user_id)throw Error('Identidade não confirmada.');
      const expira=Number(novo.expires_at)>0?Number(novo.expires_at)*1000:Date.now()+Math.max(0,Number(novo.expires_in)||0)*1000;
      if(expira<=Date.now())throw Error('Sessão inválida.');
      s.access_token=novo.access_token;s.refresh_token=novo.refresh_token;s.expira=expira;
      if(await nuvem('POST','/rest/v1/rpc/talent_vault_mfa_verificada',{},s.access_token)!==true)throw Error('Segundo fator não confirmado.');
      return contaSessao===s;
    }finally{if(mfaOperacao===marker)mfaOperacao=null;}
  }
  function retomarDestino(){
    const intent=sessionStorage.getItem(MATCH_INTENT);sessionStorage.removeItem(MATCH_INTENT);
    const destino=['#match','#perfil','#fazer','#operacao','#cands'].includes(intent)?intent:'';
    history.replaceState(null,'',location.pathname+location.search+destino);
    if(modoApp()||destino==='#match'||destino==='#perfil')navegarHash();
    else if(destino)document.getElementById(destino.slice(1))?.scrollIntoView();
  }
  function pedirConta(paraMatch=false) {
    sessionStorage.setItem(MATCH_INTENT,paraMatch?'#match':perfilVisivel?'#perfil':(['#fazer','#operacao','#cands'].includes(location.hash)?location.hash:'#inicio'));history.replaceState(null,'',location.pathname+location.search);
    const anterior=contaSessao;contaSessao=null;window.TalentMatch.stop();window.TalentProfile.clear();window.TalentQuestions.clear(true);matchVisivel=false;perfilVisivel=false;
    cloudVagas=null;cloudResumo=null;cloudError='';cloudAt='';visaoCache=undefined;window.TalentOps.clear();dados=null;chave=null;
    if(anterior)sairDaNuvem(anterior);
    telaEntrada(paraMatch?'Entre com sua conta DASSH para registrar escolhas no Match.':'Entre com sua conta DASSH para consultar a nuvem.');scrollTo(0,0);
  }
  async function entrarMatch(){
    const pane=$('#match-view'),dash=$('#conteudo');if(!pane||!dash)return;
    perfilVisivel=false;window.TalentProfile.clear();$('#perfil-view').hidden=true;matchVisivel=true;dash.hidden=true;pane.hidden=false;document.body.classList.add('tm-mode');if(modoApp())aplicarTelaApp('#match');
    if(location.hash!=='#match')history.pushState(null,'',location.pathname+location.search+'#match');
    raiz.querySelectorAll('.abas a').forEach(a=>a.dataset.s==='match'?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current'));
    scrollTo(0,0);
    const ok=await renovarSessao();if(!matchVisivel||!pane.isConnected)return;
    if(!ok){
      window.TalentMatch.stop();pane.replaceChildren();
      const h=document.createElement('h1');h.textContent='Match';
      const p=document.createElement('p');p.className='faint';p.textContent='Para revisar vagas e salvar decisões, entre com sua conta DASSH.';
      const b=document.createElement('button');b.type='button';b.className='btn lime grande';b.textContent='Entrar com a conta DASSH';b.onclick=()=>pedirConta(true);
      pane.append(h,p,b);return;
    }
    if(!window.TalentMatch.isMounted(pane))window.TalentMatch.start(contaSessao,nuvem,pane,()=>pedirConta(true));
  }
  function sairMatch(){
    const pane=$('#match-view'),dash=$('#conteudo');if(!pane||!dash)return;
    pane.hidden=true;dash.hidden=false;matchVisivel=false;document.body.classList.remove('tm-mode');window.TalentMatch.stop();
  }
  async function entrarPerfil(){
    if(perfilVisivel){window.TalentProfile.home();return;}
    const pane=$('#perfil-view'),dash=$('#conteudo');if(!pane||!dash)return;
    matchVisivel=false;document.body.classList.remove('tm-mode');window.TalentMatch.stop();$('#match-view').hidden=true;perfilVisivel=true;dash.hidden=true;pane.hidden=false;if(modoApp())aplicarTelaApp('#perfil');
    if(location.hash!=='#perfil')history.pushState(null,'',location.pathname+location.search+'#perfil');
    raiz.querySelectorAll('.abas a').forEach(a=>a.dataset.s==='perfil'?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current'));scrollTo(0,0);
    await renovarSessao();if(!perfilVisivel||!pane.isConnected)return;
    window.TalentProfile.mount(pane,contaSessao,nuvem,()=>pedirConta(false),()=>{location.hash=modoApp()?'#cands':'#ativ-sec';});
  }
  function sairPerfil(){perfilVisivel=false;$('#perfil-view').hidden=true;$('#conteudo').hidden=false;window.TalentProfile.clear();}
  function navegarHash(){
    if(!dados||!$('#match-view'))return;
    if(perfilVisivel){
      if(location.hash==='#perfil')return;
      if(!window.TalentProfile.canLeave()){history.replaceState(null,'',location.pathname+location.search+'#perfil');return;}
    }
    if(location.hash==='#match'){entrarMatch();return;}
    if(location.hash==='#perfil'){entrarPerfil();return;}
    if(modoApp()){if(matchVisivel)sairMatch();if(perfilVisivel)sairPerfil();aplicarTelaApp(location.hash);return;}
    if(matchVisivel||perfilVisivel){if(matchVisivel)sairMatch();if(perfilVisivel)sairPerfil();const id=location.hash.slice(1)||'inicio';const el=document.getElementById(id);if(el)el.scrollIntoView();}
  }
  window.addEventListener('hashchange',navegarHash);
  window.addEventListener('popstate',navegarHash);
  function habilitarPuxarAtualizar(){
    const main=$('#conteudo');
    if(!modoApp()||!main)return;
    const indicador=document.createElement('div');
    indicador.className='puxar-atualizar';
    indicador.hidden=true;
    indicador.setAttribute('aria-hidden','true');
    main.insertAdjacentElement('beforebegin',indicador);
    const LIMIAR=72;
    let toque=null,atualizando=false;
    const pode=()=>modoApp()&&!matchVisivel&&!perfilVisivel&&!document.querySelector('dialog[open]')&&main.scrollTop<=1;
    const mostrar=texto=>{
      indicador.style.top=(main.getBoundingClientRect().top+8)+'px';
      indicador.textContent=texto;
      indicador.hidden=false;
    };
    const limpar=()=>{toque=null;if(!atualizando)indicador.hidden=true;};
    main.addEventListener('touchstart',ev=>{
      limpar();
      if(atualizando||!pode()||ev.touches.length!==1||ev.target.closest('input,textarea,select,[contenteditable]'))return;
      for(let el=ev.target;el&&el!==main;el=el.parentElement){
        if(el.scrollHeight>el.clientHeight+1&&/auto|scroll/.test(getComputedStyle(el).overflowY))return;
      }
      const t=ev.touches[0];
      toque={id:t.identifier,x:t.clientX,y:t.clientY,dist:0,ativo:false};
    },{passive:true});
    main.addEventListener('touchmove',ev=>{
      if(!toque)return;
      if(ev.touches.length!==1||!pode()){limpar();return;}
      const t=ev.touches[0],dist=t.clientY-toque.y,dx=Math.abs(t.clientX-toque.x);
      if(t.identifier!==toque.id||(!toque.ativo&&(dist< -8||dx>Math.max(12,dist)))){limpar();return;}
      if(!toque.ativo&&dist<10)return;
      if(ev.cancelable)ev.preventDefault();
      toque.ativo=true;toque.dist=dist;
      mostrar(dist>=LIMIAR?'Solte para atualizar':'Puxe para atualizar');
    },{passive:false});
    main.addEventListener('touchend',async ev=>{
      const aplicar=toque?.ativo&&toque.dist>=LIMIAR&&pode()&&
        Array.from(ev.changedTouches).some(t=>t.identifier===toque.id);
      limpar();
      if(!aplicar)return;
      if(cloudLoading){toast('Atualização em andamento');return;}
      atualizando=true;mostrar('Atualizando…');
      try{await atualizarNuvem(false);}
      finally{atualizando=false;limpar();}
    },{passive:true});
    main.addEventListener('touchcancel',limpar,{passive:true});
  }
  async function atualizarNuvem(automatico=false){
    if(cloudLoading)return;
    if(automatico===true&&(!contaSessao||!dados||document.hidden||matchVisivel||perfilVisivel))return;
    const s=contaSessao;cloudLoading=true;
    try{
      if(!await renovarSessao()||contaSessao!==s){
        if(contaSessao===s&&automatico!==true)pedirConta(false);
        else if(contaSessao===s){cloudError='Sessão expirada. Entre novamente para consultar a nuvem.';pintarNuvem();}
        return;
      }
      const ok=await lerVagas(s,automatico!==true);
      if(contaSessao===s&&dados){if(automatico!==true)document.activeElement?.blur();pintarNuvem();if(automatico!==true)toast(ok?'Candidaturas atualizadas':'Não foi possível atualizar as candidaturas');}
    }finally{cloudLoading=false;}
  }
  async function sairDaNuvem(s) { try { await nuvem('POST', '/auth/v1/logout?scope=local', {}, s.access_token); } catch (_) {} }
  // com a sessão da conta: busca a chave do painel; sem linha (ou chave antiga) pede a chave uma única vez para vincular
  async function entrarComConta(s, metodo, lembrar) {
    if(!$('#veu'))veu(true);
    let linhas;
    try { linhas = await nuvem('GET', '/rest/v1/talent_acesso?select=chave', undefined, s.access_token); }
    catch (e) { veu(false); return telaEntrada(e.message); }
    const ch = linhas && linhas[0] && linhas[0].chave;
    if (!ch) {
      try {
        const piloto=await nuvem('GET','/rest/v1/talent_piloto_acesso?select=ativo&ativo=eq.true&limit=1',undefined,s.access_token);
        if(piloto?.[0]?.ativo===true){
          await cofre('apagar');env=null;dados=null;chave=null;cloudVagas=null;cloudResumo=null;visaoCache=undefined;cloudError='';cloudAt='';window.TalentOps.clear();
          finalizarSessaoConta(s);localStorage.setItem(METODO_LS,metodo);loginBusy=false;veu(false);
          return window.TalentPilot.start(raiz,contaSessao,nuvem,async()=>{const anterior=contaSessao;contaSessao=null;await sairDaNuvem(anterior);telaEntrada();});
        }
      }catch(e){await sairDaNuvem(s);veu(false);return telaEntrada('Não foi possível verificar o acesso à conta.');}
      await sairDaNuvem(s);veu(false);return telaEntrada('O acesso antecipado do Talent é por convite. Esta conta ainda não foi habilitada.');
    }
    if (ch) {
      try { finalizarSessaoConta(s);await lerVagas(contaSessao); await entrarComSenha(ch, lembrar); localStorage.setItem(METODO_LS, metodo);retomarDestino(); return; }
      catch (e) { contaSessao=null;if (e.name !== 'OperationError') { await sairDaNuvem(s);veu(false); return telaEntrada(e.message); } }
    }
    veu(false); telaVincular(s, metodo, lembrar, !!ch);
  }
  function telaVincular(s, metodo, lembrar, trocou) {
    const email = (s.user && s.user.email) || '';
    raiz.innerHTML = `<main class="entrada so-form"><div class="lado"><form class="form" id="fv">
      <span class="marca"><img src="../marca/simbolo.svg" alt=""><span>DASSH<small>TALENT</small></span></span>
      <h1>${trocou ? 'A chave mudou' : 'Ligar o painel à sua conta'}</h1>
      <div class="faint">Conta DASSH: <b>${esc(email)}</b>. ${trocou ? 'Informe a chave de acesso nova.' : 'Informe a chave de acesso uma única vez; depois é só entrar com ' + esc(NOME_METODO[metodo] || 'a conta') + '.'}</div>
      <label class="rot" for="chv">Chave de acesso</label>
      <div class="campo-senha"><input class="campo" id="chv" type="password" autocomplete="off" required><button type="button" class="ver" data-ver="chv" aria-pressed="false">ver</button></div>
      <div class="erro" id="erro" role="alert"></div>
      <button class="btn ink grande" type="submit">Ligar e entrar</button>
      <button class="linkbtn" type="button" id="cancelar">Usar outra conta</button></form></div></main>`;
    loginBusy=false;ligarVer();
    $('#cancelar').onclick = () => { sairDaNuvem(s); telaEntrada(); };
    $('#fv').addEventListener('submit', async ev => {
      ev.preventDefault();if(loginBusy)return; const chv = $('#chv').value.trim(); if (!chv) return;loginBusy=true;
      veu(true);
      try {
        env = env || await baixar();
        await abrir(env, await derivar(chv, env));   // confere antes de gravar
        await nuvem('POST', '/rest/v1/talent_acesso', { user_id: s.user.id, chave: chv, atualizado: new Date().toISOString() }, s.access_token,
          { Prefer: 'resolution=merge-duplicates,return=minimal' });
        finalizarSessaoConta(s);await lerVagas(contaSessao); await entrarComSenha(chv, lembrar); localStorage.setItem(METODO_LS, metodo);retomarDestino(); toast('Painel ligado à sua conta DASSH');
      } catch (e) {
        veu(false);
        loginBusy=false;$('#erro').textContent = e.name === 'OperationError' ? 'Chave incorreta.' : e.status === 403 || e.status === 401 ? 'Esta conta ainda não tem um DASSH Talent ativo.' : e.message;
      }
    });
  }
  function ligarVer() {
    raiz.querySelectorAll('[data-ver]').forEach(b => b.onclick = () => { const i = document.getElementById(b.dataset.ver), v = i.type === 'password'; i.type = v ? 'text' : 'password'; b.textContent = v ? 'ocultar' : 'ver'; b.setAttribute('aria-pressed', v); });
  }

  // ---------- entrada: arte cheia em cima, formulário embaixo ----------
  const ETAPAS = ['Radar', 'Triagem', 'Aprovação', 'Candidatura', 'Retorno', 'Entrevista'];
  function telaEntrada(msg = '') {
    loginBusy=false;
    document.body.classList.remove('fundador', 'dentro','tm-mode','mobile-product','portal-product');
    const ult = localStorage.getItem(ULTIMO_LS), met = localStorage.getItem(METODO_LS);
    const fita = [...ETAPAS, ...ETAPAS, ...ETAPAS, ...ETAPAS].map(n => `<span class="${n === 'Aprovação' ? 'voce' : ''}">${n === 'Aprovação' ? 'Aprovação · você' : n}</span>`).join('');
    const social = p => `<button type="button" class="btn social" data-prov="${p}">${LOGO[p]}Continuar com ${NOME_METODO[p]}${met === p ? '<span class="ultimo-uso">último usado</span>' : ''}</button>`;
    raiz.innerHTML = `
    <main class="entrada">
      <div class="arte" aria-hidden="true">
        <div class="brilho"></div>
        <div class="colunas">${[34, 52, 44, 70, 60, 86, 74, 100].map((h, i) => `<i style="height:${h}%" class="${i === 7 ? 'lime' : ''}"></i>`).join('')}</div>
        <img class="simb pulsa" src="../marca/simbolo.svg" alt="">
        <div class="fita">${fita}</div>
      </div>
      <div class="lado">
        <div class="form" id="f">
          <span class="marca"><img src="../marca/simbolo.svg" alt=""><span>DASSH<small>TALENT</small></span></span>
          <h1>Entrar</h1>
          ${ult ? `<span class="selo-ultimo">último acesso neste aparelho: ${esc(dataCurta(ult))}${met ? ' · ' + esc(NOME_METODO[met] || '') : ''}</span>` : `<div class="faint">Entre com sua conta DASSH.</div>`}
          <div class="sociais">${social('google')}${social('github')}</div>
          <div class="ou"><span>ou</span></div>
          <form id="fe" class="sub-form" ${met === 'email' ? '' : 'hidden'} autocomplete="on">
            <label class="rot" for="email">E-mail</label>
            <input class="campo" id="email" type="email" name="email" autocomplete="username" inputmode="email" autocapitalize="none" required>
            <label class="rot" for="senha">Senha</label>
            <div class="campo-senha"><input class="campo" id="senha" type="password" name="password" autocomplete="current-password" required enterkeyhint="go">
              <button type="button" class="ver" data-ver="senha" aria-pressed="false">ver</button></div>
            <button class="btn ink grande" type="submit">Entrar</button>
          </form>
          <form id="fk" class="sub-form" hidden autocomplete="off">
            <label class="rot" for="chave">Chave de acesso</label>
            <div class="campo-senha"><input class="campo" id="chave" type="password" required enterkeyhint="go"><button type="button" class="ver" data-ver="chave" aria-pressed="false">ver</button></div>
            <button class="btn ink grande" type="submit">Abrir com a chave</button>
          </form>
          <button type="button" class="btn fantasma" id="abre-email" ${met === 'email' ? 'hidden' : ''}>Entrar com e-mail e senha</button>
          <label class="linha-ck"><input type="checkbox" id="lembrar" checked> Lembrar chave do painel anterior neste aparelho</label>
          <div class="erro" id="erro" role="alert">${esc(msg)}</div>
          <button type="button" class="linkbtn" id="abre-chave">Tenho uma chave de acesso</button>
        </div>
        <div class="rodape">Ao entrar você concorda com os <a href="../../termos/">Termos</a> e a <a href="../../privacidade/">Privacidade</a>. <a href="../">Conheça o Talent</a></div>
      </div>
    </main>`;
    sincronizar(); ligarVer();
    const lembrar = () => $('#lembrar').checked, erro = m => { loginBusy=false;veu(false); if($('#erro'))$('#erro').textContent = m; };
    raiz.querySelectorAll('[data-prov]').forEach(b => b.onclick = () => irProvedor(b.dataset.prov).catch(e => erro(e.message)));
    $('#abre-email').onclick = () => { $('#fe').hidden = false; $('#fk').hidden = true; $('#abre-email').hidden = true; $('#email').focus(); };
    $('#abre-chave').onclick = () => { $('#fk').hidden = false; $('#fe').hidden = true; $('#abre-email').hidden = false; $('#chave').focus(); };
    $('#fe').addEventListener('submit', async ev => {
      ev.preventDefault(); if(loginBusy)return;loginBusy=true;veu(true);
      try { const s = await nuvem('POST', '/auth/v1/token?grant_type=password', { email: $('#email').value.trim(), password: $('#senha').value }); await entrarComConta(s, 'email', lembrar()); }
      catch (e) { erro(e.message); }
    });
    $('#fk').addEventListener('submit', async ev => {
      ev.preventDefault(); if(loginBusy)return;const s = $('#chave').value.trim(); if (!s) return;loginBusy=true;veu(true);
      try { await entrarComSenha(s, lembrar()); localStorage.setItem(METODO_LS, 'chave'); }
      catch (e) { erro(e.name === 'OperationError' ? 'Chave incorreta. Confira e tente de novo.' : (e.message || 'Não deu para abrir.')); }
    });
  }

  function telaFalha(msg) {
    veu(false);
    raiz.innerHTML = `<div class="falha"><img class="pulsa" src="../marca/simbolo.svg" alt="" width="64" height="64"><h1 style="font-size:26px">Sem conexão com os dados</h1>
      <p class="faint">${esc(msg)}</p><button class="btn ink" id="denovo">Tentar de novo</button></div>`;
    sincronizar();
    $('#denovo').onclick = iniciar;
  }

  async function entrarComSenha(senha, lembrar, sessaoConta=null) {
    env = env || await baixar();
    const k = await derivar(senha, env);
    dados = await abrir(env, k);           // senha errada falha aqui (OperationError) e nada é guardado
    chave = k;
    if (lembrar) await cofre('gravar', { k, sal: env.sal, iter: env.iter }); else await cofre('apagar');
    if(sessaoConta)finalizarSessaoConta(sessaoConta);
    entrou();
  }
  function entrou() {
    mobileFilter='todas';mobilePage=0;mobileQuery='';
    publicado = env.publicado;
    localStorage.setItem(ULTIMO_LS, new Date().toISOString());
    montar(); veu(false);
    loginBusy=false;
  }


  // Classe vem do banco (talent_classe_status): enviada | descartada | em_aberto.
  function classeVaga(c) {
    if (['enviada','descartada','em_aberto'].includes(c.classe)) return c.classe;
    if ([true,1,'true','1'].includes(c.enviada)) return 'enviada';
    if (c.estagio === 'descartada') return 'descartada';
    return 'em_aberto';
  }
  const tagClasse = c => c.status==='enviada_e_encerrada' ? 'encerrada' : ({enviada:'avancou',descartada:'encerrada',em_aberto:'analise'})[classeVaga(c)];
  const porInscricao = (a,b) => (Date.parse(b.data_inscricao)||0)-(Date.parse(a.data_inscricao)||0) || String(b.atualizada_em||'').localeCompare(String(a.atualizada_em||''));
  const Numeros = window.TalentNumeros;
  const FILTROS = Numeros.FILTROS;

  let visaoCache;
  function vagaDaFonte(v){
    const classe=Numeros.classe(v);
    return {id:v.chave,chave:v.chave,empresa:v.empresa||'',vaga:v.vaga||'',portal:v.plataforma||'',plataforma:v.plataforma||'',
      id_vaga:v.id_vaga||'',id_candidatura:v.id_candidatura||'',status:v.status,classe,enviada:classe==='enviada',
      rotulo:window.TalentOps.statusLabel({status:v.status,classe}),data_inscricao:v.data_inscricao||'',data_hora_inscricao:v.data_inscricao||'',
      atualizada_em:v.atualizada_em||'',link:linkSeguro(v.link)||''};
  }
  function visaoVagas() {
    const c=contaSessao?cloudVagas:null;
    if(visaoCache?.c===c)return visaoCache.result;
    const result={rows:(c||[]).map(vagaDaFonte)};
    visaoCache={c,result};return result;
  }
  // Os números de todas as telas: talent_vagas_resumo; se a lista lida não bater com ele, a própria lista (mesma tabela).
  function numeros(){
    if(!contaSessao||!cloudVagas)return null;
    const daLista=Numeros.contar(cloudVagas,diaBrasilia(new Date()),diaBrasilia);
    return cloudResumo&&Numeros.confere(daLista,cloudResumo)?cloudResumo:daLista;
  }
  const linhaResumo = n => Numeros.linha(n);
  function filtrarVagas(filtro,texto){
    const hoje=diaBrasilia(new Date()),f=FILTROS.find(x=>x.id===filtro)||FILTROS[0];
    const normalize=v=>String(v??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
    const q=normalize(String(texto||'').trim());
    return visaoVagas().rows.filter(r=>f.teste(r,hoje,diaBrasilia)&&(!q||normalize([r.empresa,r.vaga,r.portal,r.rotulo,r.id_vaga,r.id_candidatura].join(' ')).includes(q))).sort(porInscricao);
  }
  function pintarNumeros() {
    const n=numeros();
    document.querySelectorAll('[data-total-vagas]').forEach(el=>{el.textContent=n?n[el.dataset.totalVagas]:'—';});
    document.querySelectorAll('[data-resumo-linha]').forEach(el=>{el.textContent=linhaResumo(n);});
    const status=$('#status-numeros');
    if(status)status.textContent=cloudError||(n?'Atualizado às '+formatTime(cloudAt)+' (Brasília).':'Entre com sua conta para ver as vagas.');
  }

  // ---------- cartão de evidência (imagem gerada no aparelho) ----------
  function dataInscricao(c) {
    if (classeVaga(c) === 'enviada') return (c.data_inscricao ? horaBrasilia(c.data_inscricao) : '') || 'Data de inscrição não confirmada';
    return classeVaga(c) === 'em_aberto' ? 'Sem inscrição' : 'Não enviada';
  }

  function camposEvidencia(c, nome) {
    const v = (...xs) => xs.find(x => typeof x === 'string' && x.trim() || typeof x === 'number' && Number.isFinite(x)) ?? '';
    const enviada = classeVaga(c) === 'enviada';
    return {
      titulo: enviada ? 'Candidatura enviada' : 'Resumo da vaga',
      status: enviada ? 'ENVIO REGISTRADO NO TALENT' : 'ENVIO NÃO COMPROVADO',
      empresa: v(c.empresa) || 'Empresa não informada',
      vaga: v(c.vaga) || 'Vaga não informada',
      campos: [
        ['CANDIDATO', v(nome) || 'Não informado'],
        ['DATA E HORA DE INSCRIÇÃO', dataInscricao(c)],
        ['PORTAL / IDENTIFICADOR', [v(c.portal, c.plataforma),v(c.id),v(c.id_vaga) && 'Vaga '+c.id_vaga,v(c.id_candidatura) && 'Inscrição '+c.id_candidatura].filter(Boolean).join(' · ') || 'Não informado'],
        ['LOCAL / MODALIDADE / JORNADA', [v(c.local),v(c.modalidade),v(c.jornada,c.horario)].filter(Boolean).join(' · ') || 'Não informado'],
        ['REMUNERAÇÃO ANUNCIADA', v(c.salario_anunciado,c.faixa_salarial,c.remuneracao_anunciada) || 'Não informada'],
        ['PRETENSÃO REGISTRADA', [v(c.pretensao),!c.pretensao && c.pretensao_brl_mes ? Number(c.pretensao_brl_mes).toLocaleString('pt-BR',{style:'currency',currency:'BRL'})+' / mês' : '',v(c.regime)].filter(Boolean).join(' · ') || 'Não informada'],
        ['ETAPA ATUAL', v(c.etapa,c.rotulo,c.situacao) || 'Não informada'],
        ['ATIVIDADES DA VAGA', v(c.atividades,c.descricao_resumida,c.resumo_vaga) || 'Não informadas'],
        ['FONTE DA EVIDÊNCIA', v(c.tipo_evidencia,c.fonte_evidencia) || 'Dados do DASSH Talent']
      ],
      rodape: 'Resumo gerado pelo DASSH Talent. Não substitui o recibo oficial do portal. Dados ausentes não foram estimados.'
    };
  }

  function linhasCanvas(ctx, valor, largura) {
    const resultado=[];
    for (const par of String(valor).split(/\r?\n/)) {
      let linha='';
      for (const palavra of par.split(/\s+/).filter(Boolean)) {
        const proposta=linha ? linha+' '+palavra : palavra;
        if (ctx.measureText(proposta).width <= largura) { linha=proposta; continue; }
        if(linha) resultado.push(linha);
        linha='';
        for(const letra of palavra) {
          if(linha && ctx.measureText(linha+letra).width>largura){resultado.push(linha);linha='';}
          linha+=letra;
        }
      }
      if(linha) resultado.push(linha);
    }
    return resultado.length ? resultado : ['—'];
  }

  async function gerarImagemEvidencia(c,nome) {
    const d=camposEvidencia(c,nome);
    const brand=window.TalentBrand;
    const {img,colors:p}=await brand.ready();
    const cv=document.createElement('canvas');cv.width=1080;
    const ctx=cv.getContext('2d');if(!ctx)throw Error('Canvas indisponível.');
    const font=brand.font,inner=872,blocks=[];
    function measure(text,weight,size,lineHeight,color){
      ctx.font=font(weight,size);
      return {lines:linhasCanvas(ctx,text,inner),font:ctx.font,lineHeight,color};
    }
    function height(block){return block.lines.length*block.lineHeight;}
    const title=measure(d.vaga,600,49,64,p.ink);
    const company=measure(d.empresa,600,34,46,p.secondary);
    for(const [label,value] of d.campos){
      const l=measure(label,600,23,32,p.muted),v=measure(value,400,32,44,p.ink);
      blocks.push({l,v,h:height(l)+height(v)+42});
    }
    const disclaimer=measure(d.rodape,400,25,36,p.secondary);
    const cardTop=280, cardHeight=40+height(title)+height(company)+34+blocks.reduce((n,x)=>n+x.h,0)+28;
    const footTop=cardTop+cardHeight+40;
    cv.height=Math.max(1350,footTop+height(disclaimer)+80);
    function rounded(x,y,w,h,r,color){
      const rr=Math.min(r,w/2,h/2);ctx.beginPath();ctx.moveTo(x+rr,y);ctx.arcTo(x+w,y,x+w,y+h,rr);ctx.arcTo(x+w,y+h,x,y+h,rr);ctx.arcTo(x,y+h,x,y,rr);ctx.arcTo(x,y,x+w,y,rr);ctx.closePath();ctx.fillStyle=color;ctx.fill();
    }
    function draw(block,x,y){ctx.font=block.font;ctx.fillStyle=block.color;for(const line of block.lines){ctx.fillText(line,x,y+block.lineHeight*.79);y+=block.lineHeight;}return y;}
    ctx.fillStyle=p.bg;ctx.fillRect(0,0,cv.width,cv.height);
    brand.drawLogo(ctx,img,p,64,38,94);
    ctx.font=font(600,33);ctx.fillStyle=p.ink;ctx.fillText(d.titulo,64,173);
    rounded(64,195,952,58,29,classeVaga(c)==='enviada'?p.lime:p.card);
    ctx.font=font(600,25);ctx.fillStyle=p.ink;ctx.fillText(d.status,88,233);
    rounded(64,cardTop,952,cardHeight,p.radius*2,p.raised);
    let y=cardTop+40;y=draw(title,104,y);y=draw(company,104,y)+34;
    for(const {l,v} of blocks){
      ctx.fillStyle=p.line;ctx.fillRect(104,y,inner,2);y+=18;
      y=draw(l,104,y);y=draw(v,104,y)+24;
    }
    draw(disclaimer,104,footTop);
    return new Promise((resolve,reject)=>cv.toBlob(blob=>blob?resolve(blob):reject(new Error('Imagem indisponível')),'image/png'));
  }

  function abrirEvidencia(c) {
    const antigo=document.getElementById('dialog-evidencia'); if(antigo) antigo.remove();
    const dialog=document.createElement('dialog');
    dialog.id='dialog-evidencia';
    dialog.className='card';
    dialog.style.cssText='max-width:min(94vw,480px);width:100%;border:0;max-height:90vh;overflow:auto';
    dialog.innerHTML='<h2>Gerar evidência</h2><p class="faint">Prévia de um resumo do Talent; não substitui o comprovante do portal. Confira o nome antes de compartilhar.</p><label for="ev-nome">Nome do candidato</label><input class="campo" id="ev-nome" autocomplete="name" maxlength="160"><p><button class="btn ink" id="ev-gerar">Gerar imagem</button> <button class="btn" id="ev-fechar">Fechar</button></p><p id="ev-status" aria-live="polite"></p><img id="ev-previa" alt="Prévia do cartão de evidência" hidden style="width:100%;border-radius:12px"><p id="ev-acoes" hidden><button class="btn ink" id="ev-share">Compartilhar</button> <button class="btn" id="ev-save">Salvar PNG</button> <button class="btn" id="ev-copy">Copiar imagem</button></p>';
    document.body.append(dialog);
    const el=id=>dialog.querySelector('#'+id);
    el('ev-nome').value=String(c.candidato_nome || dados.candidato_nome || dados.perfil?.nome || '');
    let blob=null,url=null;
    dialog.addEventListener('close',()=>{if(url)URL.revokeObjectURL(url);dialog.remove();},{once:true});
    el('ev-fechar').onclick=()=>dialog.close();
    el('ev-gerar').onclick=async()=>{
      const nome=el('ev-nome').value.trim();if(!nome){el('ev-status').textContent='Informe o nome que deve constar no cartão.';return;}
      el('ev-gerar').disabled=true;el('ev-acoes').hidden=true;
      try{blob=await gerarImagemEvidencia(c,nome);if(url)URL.revokeObjectURL(url);url=URL.createObjectURL(blob);el('ev-previa').src=url;el('ev-previa').hidden=false;el('ev-acoes').hidden=false;el('ev-status').textContent='Imagem pronta. Escolha como compartilhar.';}catch(e){el('ev-status').textContent='Não foi possível gerar a imagem com a identidade oficial. Confira a conexão e tente novamente.';}finally{el('ev-gerar').disabled=false;}
    };
    el('ev-save').onclick=()=>{if(!url)return;const a=document.createElement('a');a.href=url;a.download='dassh-talent-evidencia.png';a.click();};
    el('ev-share').onclick=async()=>{if(!blob)return;const arquivo=new File([blob],'dassh-talent-evidencia.png',{type:'image/png'});try{if(navigator.canShare?.({files:[arquivo]}))await navigator.share({files:[arquivo],title:'DASSH Talent'});else el('ev-status').textContent='Compartilhamento de arquivos indisponível aqui. Salve o PNG e anexe no WhatsApp ou e-mail.';}catch(e){if(e.name!=='AbortError')el('ev-status').textContent='Não foi possível compartilhar. Use Salvar PNG.';}};
    el('ev-copy').onclick=async()=>{if(!blob)return;try{await navigator.clipboard.write([new ClipboardItem({'image/png':blob})]);el('ev-status').textContent='Imagem copiada.';}catch(e){el('ev-status').textContent='Cópia indisponível neste navegador. Use Salvar PNG.';}};
    dialog.showModal();
  }

  // ---------- painel ----------

  // No aparelho fica só o horário da última leitura; nada de nomes, salários ou links.
  const NOVIDADES_LS = 'dassh-talent:inscricoes-vistas-v2';
  function atualizarContador() {
    const el = $('#novidades-status'), btn = $('#novidades-ativar'), ler = $('#novidades-lidas');
    if (!el || !btn || !ler) return;
    let visto = null; try { visto = localStorage.getItem(NOVIDADES_LS); } catch (_) {}
    const habilitado = !!visto && Number.isFinite(Date.parse(visto));
    const n = habilitado ? visaoVagas().rows.filter(r => r.classe === 'enviada' && Date.parse(r.data_inscricao) > Date.parse(visto)).length : 0;
    el.textContent = !habilitado ? 'Contador de novidades desativado neste aparelho.' : n + (n === 1 ? ' inscrição nova desde a última leitura' : ' inscrições novas desde a última leitura');
    btn.hidden = habilitado;
    ler.hidden = !habilitado;
    const marcar = () => localStorage.setItem(NOVIDADES_LS, new Date().toISOString());
    btn.onclick = async () => {
      try {
        if ('Notification' in window && navigator.setAppBadge && Notification.permission === 'default') await Notification.requestPermission();
        marcar(); atualizarContador();
        if ('Notification' in window && Notification.permission === 'denied') toast('Contador no painel ativo; ícone depende das permissões do aparelho.');
        else toast('Contador de novidades ativo neste aparelho.');
      } catch (_) { toast('Não foi possível ativar o contador neste aparelho.'); }
    };
    ler.onclick = () => { try { marcar(); atualizarContador(); } catch (_) { toast('Não foi possível registrar a leitura.'); } };
  }
  function configurarNotificacoes(){
    const b=$('#notificacoes-ativar'),msg=$('#notificacoes-status');if(!b||!msg)return;
    function paint(){
      if(!('Notification' in window)||!('serviceWorker' in navigator)){b.hidden=true;msg.textContent='Notificações indisponíveis neste navegador. Abra pelo ícone da tela de início.';return;}
      const p=Notification.permission;b.hidden=p!=='default';
      msg.textContent=p==='granted'?'Notificações locais ativas enquanto o Talent estiver aberto. O ícone mostra perguntas sem resposta. Push com o app fechado ainda não disponível.':p==='denied'?'Notificações desativadas. Confira os ajustes do iPhone.':'Autorize notificações para receber alertas enquanto o Talent estiver aberto.';
    }
    b.onclick=async()=>{try{await Notification.requestPermission();}catch(_){}paint();};paint();
  }
  function limparContador() {
    try { localStorage.removeItem(NOVIDADES_LS); localStorage.removeItem('dassh-talent:ids-vistos-v1'); } catch (_) {}
    if (navigator.clearAppBadge) navigator.clearAppBadge().catch(()=>{});
  }

  function montar() {
    const matchPane=$('#match-view'),perfilPane=$('#perfil-view');
    const fund = localStorage.getItem(MODO_LS) === 'fundador';
    document.body.classList.add('dentro');document.body.classList.toggle('mobile-product',modoApp());document.body.classList.toggle('portal-product',!modoApp());
    document.body.classList.toggle('fundador', fund&&!modoApp());document.body.classList.toggle('tm-mode',matchVisivel);
    const n = numeros(), v = k => n ? n[k] : '—';
    raiz.innerHTML = `
    <header class="topo"><div class="cont">
      <a class="marca" href="#inicio" aria-label="DASSH Talent – início"><img class="pulsa" src="../marca/simbolo.svg" alt=""><span>DASSH<small>TALENT</small></span></a>
      <span class="esp"></span>
      <span class="selo" id="selo"><i></i><span id="selo-t"></span></span>
      <button class="btn peq view-toggle" id="view-toggle" title="Alternar experiência">${modoApp()?'Portal':'App'}</button>
      <button class="btn modo" id="modo" aria-pressed="${fund}" title="Ver os dados de desenvolvimento do produto">${fund ? 'Fundador ✓' : 'Fundador'}</button>
      <button class="btn so-largo" id="perfil-topo">Perfil</button>
      <button class="btn so-largo" id="sair" title="Sair deste aparelho">Sair</button>
    </div></header>
    <main class="cont" id="conteudo" ${matchVisivel||perfilVisivel?'hidden':''}>
      ${modoApp()?homeApp(n):`<div id="inicio" class="ancora"></div>
      <h1 data-app-screen="inicio">Sua busca agora</h1>
      <section class="card" id="nuvem-atual" data-app-screen="inicio"><div class="tit-linha"><h2>Inscrições</h2><button class="btn peq" id="atualizar-vivo">Atualizar</button></div><div id="resumo-vivo">${resumoVivo()}</div><h3>Últimas inscrições</h3><div id="lista-viva">${listaViva()}</div><button class="btn peq" id="ver-envios">Ver todas as inscrições</button></section>`}
      <section class="app-only" id="app-cands" data-app-screen="cands"><div class="tit-linha"><h1>Candidaturas</h1><button class="btn peq" id="app-cands-refresh">Atualizar</button></div>
      <p class="faint small" data-resumo-linha>${esc(linhaResumo(n))}</p>
      <select id="app-filter" class="busca" aria-label="Filtrar por situação"></select>
      <input class="busca" id="app-cands-search" placeholder="Empresa, vaga, portal ou ID" type="search" aria-label="Buscar candidaturas" value="${esc(mobileQuery)}">
      <p class="faint small" id="app-cands-count" role="status"></p><div id="app-cands-list"></div><div class="app-pager" id="app-cands-pager"></div></section>
      <section id="historico-resumo">
      <h2>Suas vagas</h2><div class="faint" id="status-numeros"></div>
      <div id="dica" class="portal-only"></div>
      <div class="kpis">
        <div class="kpi top"><b data-total-vagas="total">${v('total')}</b><span>vagas</span></div>
        <div class="kpi"><b data-total-vagas="enviada">${v('enviada')}</b><span>inscrições</span></div>
        <div class="kpi"><b data-total-vagas="em_aberto">${v('em_aberto')}</b><span>em aberto</span></div>
        <div class="kpi"><b data-total-vagas="descartada">${v('descartada')}</b><span>descartadas</span></div>
      </div>
      <p class="faint small portal-only" style="margin-bottom:16px">Vagas vistas só no Radar não entram nestes números.</p>
      </section>
      <section class="card" id="operacao"></section>
      <section class="card" id="novidades"><h2>Novidades no Talent</h2><p id="novidades-status" role="status" aria-live="polite"></p><button class="btn peq" id="novidades-ativar">Ativar contador neste aparelho</button> <button class="btn peq" id="novidades-lidas" hidden>Marcar como vistas</button><p class="faint small">Novas inscrições aparecem aqui. O selo do ícone acompanha perguntas pendentes enquanto o Talent está aberto.</p><h3>Notificações</h3><button class="btn peq" type="button" id="notificacoes-ativar" hidden>Ativar notificações</button><p class="faint small" id="notificacoes-status" role="status"></p></section>
      <div class="grade" data-app-screen="fazer">
        <section class="card" id="fazer"><h1 class="app-only">Fazer</h1><div id="perguntas-nuvem"></div><div class="legacy-actions"><hr><h2>Etapas e pendências do retrato anterior</h2><p class="small faint">Confira no portal antes de repetir uma etapa.</p><div id="acoes"></div></div></section>
        <section class="card"><h2>Processos que andaram</h2><div class="proc" id="proc"></div></section>
      </div>
      <section class="card" id="cands"><div class="tit-linha"><h2>Vagas</h2><button class="btn peq" id="csv" title="Baixar todas as vagas (CSV)">Baixar CSV</button></div>
        <div class="filtros" role="group" aria-label="Filtrar vagas">
          ${FILTROS.map(f => `<button class="chip" data-f="${f.id}" aria-pressed="${filtro === f.id}">${f.titulo} (<span data-total-vagas="${f.conta}">${v(f.conta)}</span>)</button>`).join('')}
          <input class="busca" id="busca" type="search" placeholder="Buscar empresa, vaga, portal ou ID" aria-label="Buscar empresa, vaga, portal ou ID" value="${esc(busca)}" enterkeyhint="search">
        </div>
        <div id="lista"></div>
      </section>
      <section class="card" id="ativ-sec"><h2>O que os agentes fizeram</h2><ul class="ativ" id="ativ"></ul></section>
      <div class="fund grade" id="fund-a">
        <section class="card"><h2>Candidaturas por dia</h2><div class="barras" id="barras"></div><div class="faint small" style="margin-top:8px">inscrições nos últimos dias com envio</div></section>
        <section class="card"><h2>Portais</h2><div id="motor"></div></section>
      </div>
      <section class="card fund"><h2>Atividade dos agentes</h2><ul class="diario" id="diario"></ul></section>
      <div class="rodape fim">Números do banco do DASSH Talent; o horário da última consulta aparece no topo.<br>
        <a href="../../privacidade/">Privacidade</a><a href="../../termos/">Termos</a><button class="linkbtn" id="sair2">Sair deste aparelho</button></div>
    </main>
    <main class="cont match-view" id="match-view" ${matchVisivel?'':'hidden'}></main>
    <main class="cont" id="perfil-view" ${perfilVisivel?'':'hidden'}></main>
    <nav class="abas" aria-label="Seções">
      <a href="#inicio" data-s="inicio" aria-current="page"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 11.5 12 4l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z"/></svg>Início</a>
      <a href="#fazer" data-s="fazer"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>Fazer<em class="tq-badge" hidden></em></a>
      <a href="#cands" data-s="cands"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/></svg><span class="app-nav-label">${modoApp()?'Candidaturas':'Vagas'}</span></a>
      <a href="#operacao" data-s="operacao"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4"/><path d="M12 12 19 5"/></svg>Radar</a>
      <a href="#match" data-s="match"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.8 8.6c0 4.1-8.8 9.9-8.8 9.9S3.2 12.7 3.2 8.6a4.6 4.6 0 0 1 8.8-1.9 4.6 4.6 0 0 1 8.8 1.9z"/></svg>Match</a>
      <a href="#perfil" data-s="perfil"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21v-2a8 8 0 0 1 16 0v2"/></svg>Perfil</a>
    </nav>`;
    if(matchPane){$('#match-view').replaceWith(matchPane);matchPane.hidden=!matchVisivel;}if(perfilPane){$('#perfil-view').replaceWith(perfilPane);perfilPane.hidden=!perfilVisivel;}
    pintarNumeros(); pintarAcoes(); pintarProc(); pintarLista(); pintarAtiv(); pintarFund(); selo(); dicaInstalar(); abasVivas(); atualizarContador(); configurarNotificacoes();
    window.TalentOps.mount($('#operacao'),cloudVagas,atualizarNuvem,entrarMatch);opsNeedsPaint=false;
    $('#atualizar-vivo').onclick=()=>atualizarNuvem(false);
    habilitarPuxarAtualizar();
    if(modoApp()){
      $('#all-history').onclick=()=>abrirListaApp('todas');
      $('#sent-history').onclick=()=>abrirListaApp('enviadas');
      $('#resumo-vivo').onclick=e=>{
        if(!e.target.closest('[data-open="today"]'))return;
        if(!cloudVagas)return atualizarNuvem(false);
        abrirListaApp('hoje');
      };
      $('#app-open-tasks').onclick=()=>irApp('#fazer');
    }
    $('#ver-envios').onclick=()=>{
      if(!contaSessao)return pedirConta(false);
      if(modoApp())return abrirListaApp('enviadas');
      window.TalentOps.openSent($('#operacao'),cloudVagas,atualizarNuvem,entrarMatch);
      location.hash='#operacao';$('#operacao').scrollIntoView();
    };
    $('#view-toggle').onclick=mudarModo;
    $('#app-cands-refresh').onclick=()=>atualizarNuvem(false);
    $('#app-cands-search').oninput=e=>{mobileQuery=e.target.value;mobilePage=0;pintarCandidaturasApp();};
    $('#app-filter').onchange=e=>{mobileFilter=e.target.value;mobilePage=0;pintarCandidaturasApp();};
    pintarCandidaturasApp();if(modoApp())aplicarTelaApp(location.hash,false);
    window.TalentQuestions.mount($('#perguntas-nuvem'),contaSessao,nuvem,()=>pedirConta(false));
    raiz.querySelectorAll('.abas a').forEach(a=>a.onclick=e=>{
      if(perfilVisivel&&a.dataset.s==='perfil'){e.preventDefault();window.TalentProfile.home();return;}
      if(!modoApp()&&perfilVisivel&&!window.TalentProfile.canLeave()){e.preventDefault();return;}
      if(modoApp()){e.preventDefault();irApp('#'+a.dataset.s);return;}if(a.dataset.s==='match'){e.preventDefault();entrarMatch();}else if(a.dataset.s==='perfil'){e.preventDefault();entrarPerfil();}else{if(matchVisivel)sairMatch();if(perfilVisivel)sairPerfil();}});
    if(matchVisivel||perfilVisivel)raiz.querySelectorAll('.abas a').forEach(a=>a.dataset.s===(matchVisivel?'match':'perfil')?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current'));
    const marca=$('.topo .marca');if(marca)marca.onclick=e=>{if(!modoApp()&&perfilVisivel&&!window.TalentProfile.canLeave()){e.preventDefault();return;}if(modoApp()){e.preventDefault();irApp('#inicio');return;}if(matchVisivel)sairMatch();if(perfilVisivel)sairPerfil();};
    $('#modo').onclick = () => { localStorage.setItem(MODO_LS, document.body.classList.contains('fundador') ? 'assinante' : 'fundador'); const y = scrollY; montar(); scrollTo(0, y); toast(document.body.classList.contains('fundador') ? 'Modo fundador: dados de desenvolvimento do produto' : 'Modo assinante'); };
    const sair = async () => { sessionStorage.removeItem(MATCH_INTENT); const s=contaSessao;contaSessao=null;window.TalentMatch.stop();window.TalentProfile.clear();window.TalentQuestions.clear(true);matchVisivel=false;perfilVisivel=false;if(s)await sairDaNuvem(s); await cofre('apagar'); limparContador(); cloudVagas = null; cloudResumo = null; cloudError = ''; cloudAt = ''; visaoCache=undefined; window.TalentOps.clear(); chave = null; dados = null; telaEntrada(); };
    $('#perfil-topo').onclick=entrarPerfil;
    $('#sair').onclick = sair; $('#sair2').onclick = sair;
    $('#csv').onclick = baixarCSV;
    raiz.querySelectorAll('.chip').forEach(b => b.onclick = () => { filtro = b.dataset.f; limite = 40; raiz.querySelectorAll('.chip').forEach(x => x.setAttribute('aria-pressed', x === b)); pintarLista(); });
    let t; $('#busca').addEventListener('input', e => { clearTimeout(t); t = setTimeout(() => { busca = e.target.value; limite = 40; pintarLista(); }, 180); });
    sincronizar();
  }

  // barra de abas do celular acompanha a rolagem (marca só a seção visível)
  function abasVivas() {
    if(abasObserver)abasObserver.disconnect();
    if (modoApp()||!('IntersectionObserver' in window)) return;
    const links = [...raiz.querySelectorAll('.abas a')];
    const io = abasObserver = new IntersectionObserver(es => es.forEach(e => {
      if (matchVisivel||perfilVisivel||!e.isIntersecting) return;
      links.forEach(a => a.dataset.s === e.target.id ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
    }), { rootMargin: '-40% 0px -55% 0px' });
    ['inicio', 'fazer', 'cands', 'operacao', 'ativ-sec'].forEach(id => { const el = document.getElementById(id); if (el) io.observe(el); });
  }

  function dicaInstalar() {
    const d = $('#dica'); if (!d || instalado() || localStorage.getItem(DICA_LS)) return;
    if (!ios && !matchMedia('(max-width:760px)').matches) return;
    d.innerHTML = `<div class="dica"><span>${ios ? 'Para abrir como app: toque em <b>Compartilhar</b> e depois em <b>Adicionar à Tela de Início</b>.' : 'Instale como app pelo menu do navegador: <b>Instalar app</b>.'}</span><button class="btn peq" id="dica-ok">Entendi</button></div>`;
    $('#dica-ok').onclick = () => { localStorage.setItem(DICA_LS, '1'); d.innerHTML = ''; };
  }

  function baixarCSV() {
    const cols = [['chave','chave'], ['empresa','empresa'], ['vaga','vaga'], ['portal','portal'], ['situacao','rotulo'], ['classe','classe'], ['data_inscricao','data_inscricao'], ['id_vaga','id_vaga'], ['id_candidatura','id_candidatura'], ['link','link']];
    const q = v => '"' + String(v ?? '').replace(/"/g, '""') + '"';
    const csv = '\ufeff' + [cols.map(c => c[0]).join(';'), ...visaoVagas().rows.slice().sort(porInscricao).map(c => cols.map(([, k]) => q(c[k])).join(';'))].join('\r\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    a.download = `dassh-talent-candidaturas-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    toast('CSV gerado neste aparelho');
  }

  function prazoTag(a) {
    if (a.dias == null) return '';
    if (a.dias < 0) return `<span class="tag vence">venceu</span>`;
    if (a.dias === 0) return `<span class="tag vence">hoje</span>`;
    return `<span class="tag ${a.dias <= 3 ? 'vence' : ''}">${esc(a.dias)} ${a.dias === 1 ? 'dia' : 'dias'}</span>`;
  }

  function pintarAcoes() {
    const ac = dados.acoes || [];
    $('#acoes').innerHTML = ac.length ? ac.slice(0, 8).map(a => `<div class="acao"><div style="flex:1"><b>${esc(a.titulo)}</b>
      <p>${esc(String(a.texto || ''))}</p><div class="tags">${prazoTag(a)}${(a.ids || []).slice(0, 3).map(i => `<span class="tag">${esc(i)}</span>`).join('')}
      ${linkSeguro(a.link) ? `<a class="tag lime" href="${esc(a.link)}" target="_blank" rel="noopener noreferrer">Abrir</a>` : ''}</div></div></div>`).join('')
      : '<div class="faint">Nada pendente com você. Os agentes seguem trabalhando.</div>';
  }

  function pintarProc() {
    const cs = dados.candidaturas || [];
    const p = [...cs.filter(c => c.estagio === 'avancou'), ...cs.filter(c => c.estagio === 'acao')].slice(0, 12);
    $('#proc').innerHTML = p.length ? p.map(c => `<div class="pr"><div><b>${esc(c.empresa)}</b><div class="faint">${esc(c.vaga)}</div><div class="faint">${esc(c.etapa || c.situacao)}</div></div>
      <div style="text-align:right"><span class="tag ${esc(c.estagio)}">${esc(c.rotulo)}</span>${c.prazo ? `<div class="faint small" style="margin-top:6px">prazo ${esc(c.prazo)}</div>` : ''}</div></div>`).join('')
      : '<div class="vazio">Nenhum processo avançou ainda. Quando avançar, aparece aqui.</div>';
  }

  function filtrar() { return filtrarVagas(filtro, busca); }

  function pintarLista() {
    const l = filtrar(), vis = l.slice(0, limite);
    $('#lista').innerHTML = l.length ? `<table><thead><tr><th>Empresa e vaga</th><th>Situação</th><th class="so-largo">Portal</th><th class="so-largo">Data da inscrição</th></tr></thead><tbody>
      ${vis.map((c, i) => `<tr class="linha" data-link="${esc(linkSeguro(c.link))}" tabindex="0"><td><b>${esc(c.empresa)}</b><div class="faint">${esc(c.vaga)}</div><div class="faint mono so-estreito">${esc(c.portal)} · ${esc(dataInscricao(c))}</div><button type="button" class="btn peq" style="margin-top:8px" data-ev="${i}">Gerar evidência</button></td>
        <td><span class="tag ${tagClasse(c)}">${esc(c.rotulo)}</span></td><td class="so-largo faint">${esc(c.portal)}</td>
        <td class="so-largo faint mono">${esc(dataInscricao(c))}</td></tr>`).join('')}
      </tbody></table>${l.length > limite ? `<button class="btn mais" id="mais">Mostrar mais (${l.length - limite})</button>` : ''}`
      : '<div class="vazio">Nenhuma vaga com esse filtro.</div>';
    raiz.querySelectorAll('tr.linha').forEach(tr => {
      const ir = () => { if (tr.dataset.link) window.open(tr.dataset.link, '_blank', 'noopener,noreferrer'); };
      tr.onclick = ir; tr.onkeydown = e => { if (e.key === 'Enter') ir(); };
    });
    raiz.querySelectorAll('[data-ev]').forEach(b => { b.onkeydown = e => e.stopPropagation(); b.onclick = e => { e.stopPropagation(); abrirEvidencia(vis[Number(b.dataset.ev)]); }; });
    const m = $('#mais'); if (m) m.onclick = () => { limite += 60; pintarLista(); };
  }

  function pintarAtiv() {
    const fund = document.body.classList.contains('fundador');
    const a = (dados.atividade || []).filter(e => fund || ['candidatura enviada', 'mudança de status', 'nova pendência sua', 'descartou'].includes(e.o_que)).slice(0, fund ? 30 : 12);
    $('#ativ').innerHTML = a.length ? a.map(e => `<li><time>${esc(dataCurta(e.quando))}</time><span><b>${esc(e.empresa || e.agente)}</b> · ${esc(e.o_que)}${e.texto ? ` — <span class="faint">${esc(String(e.texto).slice(0, 140))}</span>` : ''}</span></li>`).join('')
      : '<li class="faint">Sem atividade recente.</li>';
  }

  function pintarFund() {
    const f = (dados && dados.fundador) || {}, rows = visaoVagas().rows.filter(r => r.classe === 'enviada');
    const s = Numeros.porDia(rows, diaBrasilia, 14), portais = Numeros.porPortal(rows);
    const mx = Math.max(1, ...s.map(x => x.n));
    $('#barras').innerHTML = s.map(x => `<div style="height:${Math.round(100 * x.n / mx)}%" title="${esc(x.d)}: ${esc(x.n)}"><span>${esc(x.n)}</span></div>`).join('') || '<p class="faint small">Sem inscrições com data.</p>';
    $('#motor').innerHTML = `<div class="proc">
      <div class="pr"><div><b>Inscrições por portal</b><div class="faint">${portais.map(([p, n]) => `${esc(p)} ${esc(n)}`).join(' · ') || '—'}</div></div></div></div>`;
    $('#diario').innerHTML = (f.diario || []).map(d => `<li><b>${esc(dataCurta(d.quando))} · ${esc(d.agente)}</b><div class="faint">${esc(d.texto)}</div></li>`).join('') || '<li class="faint">Sem atividade.</li>';
  }

  function selo() {
    const el = $('#selo'); if (!el) return;
    const velho = publicado && (Date.now() - new Date(publicado)) > 6 * 3600e3;
    el.classList.toggle('velho', !!velho);
    $('#selo-t').textContent = haQuanto(publicado) + (velho ? ' · dados desatualizados' : '');
    el.title = 'Histórico anterior atualizado pelo agente ' + haQuanto(publicado);
    if(cloudAt&&cloudVagas){el.classList.toggle('velho',!!cloudError||Date.now()-Date.parse(cloudAt)>90000);$('#selo-t').textContent=cloudError?'Nuvem · atualização pendente':'Nuvem · '+haQuanto(cloudAt);el.title='Última consulta à nuvem: '+horaBrasilia(cloudAt);}
  }

  // ---------- atualização no lugar: só baixa de novo quando o agente publicou ----------
  async function vigiar() {
    if (!dados || !chave || modoApp() || matchVisivel || perfilVisivel || cloudLoading) return;
    try {
      const s = await (await fetch(STATUS + '?t=' + Date.now(), { cache: 'no-store' })).json();
      if (s.publicado && s.publicado !== publicado) {
        const e = await baixar(); const d = await abrir(e, chave);
        env = e; dados = d; publicado = e.publicado;
        const y = scrollY; montar(); scrollTo(0, y); toast('Dados atualizados pelo agente');
      } else selo();
    } catch (_) { selo(); /* sem rede ou chave trocada: mantém o que já está na tela */ }
  }

  async function iniciar() {
    // link pronto do dono (#k=…): usa a senha uma vez, guarda só a chave e limpa o endereço
    if(['#match','#perfil','#fazer','#operacao','#cands'].includes(location.hash)){sessionStorage.setItem(MATCH_INTENT,location.hash);history.replaceState(null,'',location.pathname+location.search);}
    const h = new URLSearchParams(location.hash.slice(1));
    const doLink = h.get('k'); if (doLink) history.replaceState(null, '', location.pathname);
    const antiga = localStorage.getItem('dassh-talent:k'); if (antiga) localStorage.removeItem('dassh-talent:k');   // a versão 1 guardava a senha: migra e apaga
    const volta = await voltaDoProvedor();
    if (volta) return volta.sessao ? entrarComConta(volta.sessao, volta.metodo, volta.lembrar) : telaEntrada(volta.erro);
    // Uma chave lembrada ainda pode abrir o painel; o Match solicitará a conta apenas se necessário.
    const senha = doLink || antiga;
    if (senha) {
      veu(true);
      try { return await entrarComSenha(senha, true); } catch (_) { veu(false); return telaEntrada('Entre com a senha de acesso.'); }
    }
    if(localStorage.getItem(METODO_LS)!=='chave')return telaEntrada('Entre com sua conta DASSH para usar todas as áreas em uma única sessão.');
    const guardada = await cofre('ler');
    if (!guardada) return telaEntrada();
    try { env=await baixar(); } catch(e) {return telaFalha(e.message||'Verifique a internet.');}
    if (guardada.sal !== env.sal || guardada.iter !== env.iter) { await cofre('apagar'); return telaEntrada('A chave de acesso mudou. Entre de novo.'); }
    veu(true);
    try { dados = await abrir(env, guardada.k); chave = guardada.k; entrou(); }
    catch (_) { veu(false); await cofre('apagar'); telaEntrada('A senha mudou. Entre de novo.'); }
  }

  if ('serviceWorker' in navigator && isSecureContext) {
    navigator.serviceWorker.register('sw.js').then(reg=>reg.getNotifications({tag:'talent-teste-local'})).then(ns=>ns.forEach(n=>n.close())).catch(() => {});
    navigator.serviceWorker.addEventListener('message',e=>{if(e.data?.type==='talent-notification-open-fazer'&&dados&&document.getElementById('fazer')){location.hash='#fazer';navegarHash();if(!modoApp())document.getElementById('fazer').scrollIntoView();}});
  }
  setInterval(vigiar, 120000);
  setInterval(()=>atualizarNuvem(true),30000);
  setInterval(()=>{if(!document.hidden&&contaSessao)renovarSessao();},60000);
  document.addEventListener('visibilitychange', async () => { if (!document.hidden){if(contaSessao){await renovarSessao();await atualizarNuvem(true);}vigiar();} });
  iniciar();
})();
