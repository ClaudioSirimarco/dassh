/* DASSH Talent — app web do assinante (celular primeiro).
   Entra só pela conta DASSH (Supabase Auth). Tudo que aparece vem do banco: números e lista de talent_vagas,
   atividade de talent_cloud_eventos, esteira de talent_engine_saude. Não existe mais arquivo cifrado nem chave do painel.
   Segurança (mesmas regras da auditoria do DASSH Code):
   - "manter conectado" guarda só o refresh token, cifrado (AES-GCM) no IndexedDB; com Face ID a chave sai do WebAuthn PRF (unlock.js);
   - tudo que vem dos dados entra na tela por esc() (sem HTML cru), links só http(s), CSP fechada no index.html. */
(() => {
  'use strict';
  if(window.TalentCargaFalhou)return; // faltou uma parte do app: brand.js recarrega ou avisa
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
  // Mesa de trabalho: modo portal num computador (≥ 1100 px). Abaixo disso, tudo continua como antes.
  const mqMesa=matchMedia('(min-width:1100px)');
  const modoMesa=()=>!modoApp()&&mqMesa.matches;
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
    return '<article class="mobile-job" data-ficha="'+esc(r.chave)+'"><div class="mobile-job-top"><b>'+esc(r.empresa||'Empresa não informada')+
      '</b><span class="tag '+tagClasse(r)+'">'+esc(r.rotulo)+'</span></div>'+
      '<h3>'+esc(r.vaga||'Vaga não informada')+'</h3><p class="faint small">'+esc(meta.filter(Boolean).join(' · '))+'</p>'+
      (ids.some(Boolean)?'<details class="small faint"><summary>Identificadores</summary>'+esc(ids.filter(Boolean).join(' · '))+'</details>':'')+
      '<div class="mobile-job-acoes"><button type="button" class="btn peq ink" data-ficha="'+esc(r.chave)+'">Ver ficha</button>'+
      (url?'<a class="btn peq" href="'+esc(url)+'" target="_blank" rel="noopener noreferrer">'+(enviada?'Ver processo':'Ver vaga')+'</a>':'')+'</div></article>';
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
  let dentro = false, filtro = 'todas', busca = '', limite = 15;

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
  // A sessão vive em memória. Só com "manter conectado" o refresh token vai, cifrado, para o IndexedDB (unlock.js).
  const NUVEM = 'https://hxrdhetvrejiyrfdcfjo.supabase.co', NUVEM_CHAVE = 'sb_publishable_v8iFSJ-BblooLQidj2XXyw_iQ63m5GR';
  const K_PKCE = 'dassh-talent:pkce', METODO_LS = 'dassh-talent:metodo';
  const NOME_METODO = { google: 'Google', github: 'GitHub', email: 'e-mail' };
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
    sessionStorage.setItem(K_PKCE, JSON.stringify({ v, prov, manter: $('#manter')?.checked !== false, biometria: !!$('#bio')?.checked && !$('#bio').disabled }));
    veu(true);
    location.href = NUVEM + '/auth/v1/authorize?' + new URLSearchParams({ provider: prov, redirect_to: location.origin + location.pathname, code_challenge: c, code_challenge_method: 's256' });
  }
  async function voltaDoProvedor() {   // ?code=… (PKCE) ou ?error=…: troca o código pela sessão e limpa a barra de endereços
    const q = new URLSearchParams(location.search), code = q.get('code'), err = q.get('error_description') || q.get('error');
    if (!code && !err) return null;
    history.replaceState(null, '', location.pathname);
    let pk = null; try { pk = JSON.parse(sessionStorage.getItem(K_PKCE) || 'null'); } catch (_) {} sessionStorage.removeItem(K_PKCE);
    if (err || !pk) return { erro: err ? 'Login não concluído: ' + err : 'Login não concluído. Tente de novo.' };
    try { return { sessao: await nuvem('POST', '/auth/v1/token?grant_type=pkce', { auth_code: code, code_verifier: pk.v }), metodo: pk.prov, manter: pk.manter !== false, biometria: !!pk.biometria }; }
    catch (e) { return { erro: e.message }; }
  }
  // Fonte única: a lista é talent_vagas (uma linha por vaga) e os números são talent_vagas_resumo.
  // Nenhuma tela conta outra tabela. Se a lista e o resumo não baterem (leitura no meio de uma gravação), lê de novo.
  let cloudVagas = null, cloudResumo = null, cloudError = '', cloudAt = '', cloudOwner=null, opsNeedsPaint=false, dadosVersao=0;
  // talent_vagas.ficha (contrato 2.3); se a coluna não existir no banco, segue sem ela.
  let fichaNoBanco=true, cloudEventos=null;
  async function lerTodasVagas(s){
    const cols='chave,plataforma,empresa,vaga,id_vaga,id_candidatura,status,classe,situacao,data_inscricao,link,origens,atualizada_em';
    const vs=[],size=1000;
    for(;;){
      let part;
      try{part=await nuvem('GET','/rest/v1/talent_vagas?select='+cols+(fichaNoBanco?',ficha':'')+'&order=chave.asc&limit='+size+'&offset='+vs.length,undefined,s.access_token);}
      catch(e){if(fichaNoBanco&&e.status===400){fichaNoBanco=false;return lerTodasVagas(s);}throw e;}
      if(!Array.isArray(part))throw Error('Resposta inválida');
      vs.push(...part);if(part.length<size)return vs;
    }
  }
  async function lerExtras(s){
    const [e]=await Promise.allSettled([
      nuvem('GET','/rest/v1/talent_cloud_eventos?select=source_key,tipo,dados,created_at&order=created_at.desc&limit=40',undefined,s.access_token)]);
    if(contaSessao!==s)return;
    cloudEventos=e.status==='fulfilled'&&Array.isArray(e.value)?e.value:null;
  }
  // pre: a primeira leitura já disparada em paralelo com a verificação de acesso (entrada mais rápida)
  async function lerVagas(s,carregarOperacao=true,pre=null) {
    if(contaSessao!==s)return false;
    if(cloudOwner!==s){cloudVagas=null;cloudResumo=null;cloudEventos=null;cloudAt='';cloudError='';cloudOwner=s;visaoCache=undefined;dadosVersao++;}
    let ok=false;
    try {
      let vs=null,resumo=null;
      for(let tentativa=0;tentativa<2;tentativa++){
        const adiantada=tentativa===0&&pre?await pre:null;
        const [lista,r]=adiantada||await Promise.all([lerTodasVagas(s),lerResumo(s)]);
        if(contaSessao!==s)return false;
        vs=lista;resumo=resumoDaFonte(r);
        if(Numeros.confere(Numeros.contar(vs,diaBrasilia(new Date()),diaBrasilia),resumo))break;
      }
      if(JSON.stringify(vs)!==JSON.stringify(cloudVagas)){opsNeedsPaint=true;dadosVersao++;}
      cloudVagas=vs;cloudResumo=resumo;visaoCache=undefined;cloudAt=new Date().toISOString();cloudError='';ok=true;
    }catch(_){if(contaSessao!==s)return false;cloudError='Não foi possível atualizar agora. Mostrando a última consulta.';}
    if(carregarOperacao&&contaSessao===s){const [o]=await Promise.allSettled([window.TalentOps.load(s,nuvem),lerExtras(s)]);if(contaSessao===s){if(o.status==='rejected')window.TalentOps.clear();opsNeedsPaint=true;}}
    return ok&&contaSessao===s;
  }
  // Uma linha só. select=* de propósito: pedir pelo nome uma coluna que o banco ainda não tem derrubaria todos os números.
  function lerResumo(s){return nuvem('GET','/rest/v1/talent_vagas_resumo?select=*',undefined,s.access_token);}
  // Radar e eventos da operação (pesados) chegam depois que o app já abriu, sem travar a entrada.
  async function carregarOperacaoDepois(s){
    const [o]=await Promise.allSettled([window.TalentOps.load(s,nuvem),lerExtras(s)]);
    if(contaSessao!==s)return;
    if(o.status==='rejected')window.TalentOps.clear();
    opsNeedsPaint=true;if(!dentro)return;
    // pinta só o que depende da operação: a lista e os números já estão na tela e não piscam
    const op=$('#operacao');
    if(op&&!op.contains(document.activeElement)){window.TalentOps.mount(op,cloudVagas,atualizarNuvem,entrarMatch);opsNeedsPaint=false;}
    if(modoMesa())window.TalentMesa.pintar();
    if($('#barras'))pintarFund();
    if($('#ativ')){pintarAtiv();pintarProc();pintarAcoes();}
  }
  function resumoDaFonte(r){
    const x=Array.isArray(r)?(r[0]||{}):null;
    if(!x)throw Error('Resumo inválido');
    const out={total:Number(x.total)||0,enviada:Number(x.enviadas)||0,descartada:Number(x.descartadas)||0,em_aberto:Number(x.em_aberto)||0,hoje:Number(x.enviadas_hoje)||0};
    // em aberto por dono e a esteira (fila do robô, Match, vagas esperando a pessoa): a esteira ainda NÃO está nos números acima
    for(const k of ['aberto_robo','aberto_voce','aberto_conferir','aberto_decidir','esteira_fila','esteira_match','vagas_esperando'])if(x[k]!=null)out[k]=Number(x[k])||0;
    return out;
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
      const badge=r.status==='enviada_e_encerrada'?'Encerrada':'Enviada';
      const body='<span class="company-mark" aria-hidden="true">'+esc(Array.from(company.trim())[0]?.toUpperCase()||'•')+'</span>'+
        '<span class="job-copy"><b>'+esc(company)+'</b><span>'+esc(r.vaga||'Vaga não informada')+'</span>'+
        '<small><span class="'+(badge==='Encerrada'?'closed':'sent')+'">'+badge+'</span> · '+esc(when)+'</small></span>';
      return '<button type="button" class="recent-job" data-ficha="'+esc(r.chave)+'" aria-label="Ver ficha: '+esc(company)+'">'+body+chevron+'</button>';
    }).join('');
  }
  function homeApp(n){
    const v=k=>n?n[k]:'—';
    return `<div id="inicio" data-app-screen="inicio">
      <div class="home-title"><h1>Minhas candidaturas</h1>
      <button id="atualizar-vivo" type="button" aria-label="Atualizar candidaturas"><svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M20 11a8 8 0 1 0-2 6M20 5v6h-6"/></svg></button></div>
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
    return '<div class="proc">'+(ultimasInscricoes(8).map(r=>{const url=linkSeguro(r.link);return '<div class="pr" data-ficha="'+esc(r.chave)+'" tabindex="0" role="button"><div><b>'+esc(r.empresa)+'</b><div class="faint">'+esc(r.vaga)+'</div><div class="faint">Inscrição: '+esc(horaBrasilia(r.data_inscricao))+' · '+esc(r.id_candidatura||'ID não informado')+'</div></div><div><span class="tag '+tagClasse(r)+'">'+esc(r.rotulo)+'</span>'+(url?'<div><a class="linkbtn" target="_blank" rel="noopener noreferrer" href="'+esc(url)+'">Ver processo</a></div>':'')+'</div></div>';}).join('')||'<p class="faint">Nenhuma inscrição ainda.</p>')+'</div>';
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
    if($('#ativ')){pintarAtiv();pintarProc();pintarAcoes();}
    atualizarContador();
    selo();
    if(modoMesa())window.TalentMesa.pintar();
  }
  const MATCH_INTENT = 'dassh-talent:match-intent';
  let contaSessao=null, matchVisivel=false, perfilVisivel=false, cloudLoading=false, abasObserver=null;
  function sessaoValida(s=contaSessao){return !!s?.access_token && Date.now()<s.expira;}
  let renovacao=null,mfaOperacao=null;
  function finalizarSessaoConta(s) {
    const expira=Number(s.expires_at)>0?Number(s.expires_at)*1000:Date.now()+Math.max(0,Number(s.expires_in)||0)*1000;
    if(!s.access_token||!s.user?.id||expira<=Date.now())throw Error('Sessão inválida. Entre novamente.');
    const meta=s.user.user_metadata||{};
    contaSessao={access_token:s.access_token,refresh_token:s.refresh_token||null,expira,user_id:s.user.id,email:s.user.email||'',nome:String(meta.full_name||meta.name||'')};
    const ativa=contaSessao;ativa.verificarTotp=(factor,code)=>verificarTotp(ativa,factor,code);
    matchVisivel=false;perfilVisivel=false;document.body.classList.remove('tm-mode');
  }
  // Refresh token em memória; com "manter conectado", cada token novo é cifrado de novo no aparelho (nunca em localStorage ou URL).
  function girouToken(s){if(s===contaSessao&&s.refresh_token)window.TalentUnlock.regravar(s.user_id,s.refresh_token).catch(()=>{});}
  async function renovarSessao(){
    const s=contaSessao;if(!s)return false;
    if(mfaOperacao?.sessao===s)return sessaoValida(s);
    if(s.expira-Date.now()>120000)return true;
    if(!s.refresh_token)return sessaoValida(s);
    if(renovacao?.sessao===s)return renovacao.promise;
    const promise=(async()=>{
      try{
        // outra aba (ou o Back-office) pode já ter girado o token: renova com o mais novo guardado neste aparelho
        const guardado=await window.TalentUnlock.atual(s.user_id).catch(()=>null);
        if(contaSessao!==s)return false;
        if(guardado&&guardado!==s.refresh_token)s.refresh_token=guardado;
        const novo=await nuvem('POST','/auth/v1/token?grant_type=refresh_token',{refresh_token:s.refresh_token});
        if(contaSessao!==s||novo?.user?.id!==s.user_id||!novo.access_token||!novo.refresh_token)return false;
        const expira=Number(novo.expires_at)>0?Number(novo.expires_at)*1000:Date.now()+Math.max(0,Number(novo.expires_in)||0)*1000;
        if(expira<=Date.now())return false;
        s.access_token=novo.access_token;s.refresh_token=novo.refresh_token;s.expira=expira;girouToken(s);return true;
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
      s.access_token=novo.access_token;s.refresh_token=novo.refresh_token;s.expira=expira;girouToken(s);
      if(await nuvem('POST','/rest/v1/rpc/talent_vault_mfa_verificada',{},s.access_token)!==true)throw Error('Segundo fator não confirmado.');
      return contaSessao===s;
    }finally{if(mfaOperacao===marker)mfaOperacao=null;}
  }
  function retomarDestino(){
    const intent=sessionStorage.getItem(MATCH_INTENT);sessionStorage.removeItem(MATCH_INTENT);
    const destino=['#match','#perfil','#fazer','#operacao','#cands'].includes(intent)?intent:'';
    history.replaceState(null,'',location.pathname+location.search+destino);
    if(modoApp()||modoMesa()||destino==='#match'||destino==='#perfil')navegarHash();
    else if(destino)document.getElementById(destino.slice(1))?.scrollIntoView();
  }
  function pedirConta(paraMatch=false) {
    sessionStorage.setItem(MATCH_INTENT,paraMatch?'#match':perfilVisivel?'#perfil':(['#fazer','#operacao','#cands'].includes(location.hash)?location.hash:'#inicio'));history.replaceState(null,'',location.pathname+location.search);
    const anterior=contaSessao;contaSessao=null;window.TalentOnboarding?.fechar();window.TalentMatch.stop();window.TalentProfile.clear();window.TalentQuestions.clear(true);matchVisivel=false;perfilVisivel=false;
    cloudVagas=null;cloudResumo=null;cloudError='';cloudAt='';visaoCache=undefined;window.TalentOps.clear();dentro=false;
    if(anterior)sairDaNuvem(anterior);
    telaEntrada('',paraMatch?'Entre com sua conta DASSH para registrar escolhas no Match.':'Sua sessão terminou. Entre de novo para continuar.');scrollTo(0,0);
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
    if(!dentro||!$('#match-view'))return;
    if(perfilVisivel){
      if(location.hash==='#perfil')return;
      if(!window.TalentProfile.canLeave()){history.replaceState(null,'',location.pathname+location.search+'#perfil');return;}
    }
    if(location.hash==='#match'){entrarMatch();return;}
    if(location.hash==='#perfil'){entrarPerfil();return;}
    if(modoApp()){if(matchVisivel)sairMatch();if(perfilVisivel)sairPerfil();aplicarTelaApp(location.hash);return;}
    if(modoMesa()){if(matchVisivel)sairMatch();if(perfilVisivel)sairPerfil();window.TalentMesa.secao(telaMesa(location.hash));return;}
    if(matchVisivel||perfilVisivel){if(matchVisivel)sairMatch();if(perfilVisivel)sairPerfil();const id=location.hash.slice(1)||'inicio';const el=document.getElementById(id);if(el)el.scrollIntoView();}
  }
  window.addEventListener('hashchange',navegarHash);
  window.addEventListener('popstate',navegarHash);
  function habilitarPuxarAtualizar(){
    const main=$('#conteudo');
    if(!modoApp()||!main||!window.TalentElastico)return;
    window.TalentElastico.ligar(main,{
      pode:()=>modoApp()&&!matchVisivel&&!perfilVisivel&&!document.querySelector('dialog[open]'),
      ocupado:()=>cloudLoading,
      atualizar:()=>atualizarNuvem(false),
      sincronizar});
  }
  async function atualizarNuvem(automatico=false){
    if(cloudLoading)return;
    if(automatico===true&&(!contaSessao||!dentro||document.hidden||matchVisivel||perfilVisivel))return;
    const s=contaSessao;cloudLoading=true;
    try{
      if(!await renovarSessao()||contaSessao!==s){
        if(contaSessao===s&&automatico!==true)pedirConta(false);
        else if(contaSessao===s){cloudError='Sessão expirada. Entre novamente para consultar a nuvem.';pintarNuvem();}
        return;
      }
      const ok=await lerVagas(s,automatico!==true);
      if(contaSessao===s&&dentro){if(automatico!==true)document.activeElement?.blur();pintarNuvem();if(automatico!==true)toast(ok?'Candidaturas atualizadas':'Não foi possível atualizar as candidaturas');}
    }finally{cloudLoading=false;}
  }
  async function sairDaNuvem(s) { try { await nuvem('POST', '/auth/v1/logout?scope=local', {}, s.access_token); } catch (_) {} }
  // com a sessão da conta: busca a chave do painel; sem linha (ou chave antiga) pede a chave uma única vez para vincular
  // Quem é assinante: tem a linha de acesso (só o user_id é lido) ou já tem vagas. Piloto: convite ativo.
  async function verificarAcesso(s){
    const t=s.access_token;
    const [a,r,p]=await Promise.allSettled([
      nuvem('GET','/rest/v1/talent_acesso?select=user_id&limit=1',undefined,t),
      nuvem('GET','/rest/v1/talent_vagas_resumo?select=total',undefined,t),
      nuvem('GET','/rest/v1/talent_piloto_acesso?select=ativo&ativo=eq.true&limit=1',undefined,t)]);
    if(a.status==='fulfilled'&&Array.isArray(a.value)&&a.value.length)return 'assinante';
    if(r.status==='fulfilled'&&Number(r.value?.[0]?.total)>0)return 'assinante';
    if(p.status==='fulfilled'&&p.value?.[0]?.ativo===true)return 'piloto';
    if([a,r,p].every(x=>x.status==='rejected'))throw Error('Sem resposta do servidor.');
    return 'nenhum';
  }
  // ---------- Back-office: a entrada é ESTA (mesma tela, mesmos provedores, mesma sessão) ----------
  // /backoffice/ manda para cá com ?volta=backoffice quando não há sessão; depois de entrar, a sessão passa para lá
  // (TalentUnlock.passar) e a aba volta ao Back-office. Quem decide o acesso ao Back-office é o próprio Back-office
  // (talent_admin_membros + autenticador), então aqui não se confere assinatura.
  const VOLTA_SS='dassh-talent:volta';
  function lerPedidoVolta(){
    const q=new URLSearchParams(location.search);if(q.get('volta')!=='backoffice')return;
    const rota=q.get('rota')||'';
    try{sessionStorage.setItem(VOLTA_SS,JSON.stringify({rota:/^\/[a-z0-9/-]{0,60}$/.test(rota)?rota:'',em:Date.now()}));}catch(_){}
    q.delete('volta');q.delete('rota');const qs=q.toString();
    history.replaceState(null,'',location.pathname+(qs?'?'+qs:'')+location.hash);
  }
  function voltaPendente(){
    let v=null;try{v=JSON.parse(sessionStorage.getItem(VOLTA_SS)||'null');}catch(_){}
    if(!v||!(Date.now()-Number(v.em)<900000)){try{sessionStorage.removeItem(VOLTA_SS);}catch(_){}return '';}
    return new URL('../../backoffice/'+(v.rota?'#'+v.rota:''),location.href).href;
  }
  async function irParaBackoffice(s,metodo,op,destino){
    const U=window.TalentUnlock;
    if(!s?.access_token||!s?.refresh_token||!s?.user?.id){loginBusy=false;veu(false);return telaEntrada('Sessão inválida. Entre novamente.');}
    try{sessionStorage.removeItem(VOLTA_SS);}catch(_){}
    try{if(metodo)localStorage.setItem(METODO_LS,metodo);localStorage.setItem(ULTIMO_LS,new Date().toISOString());}catch(_){}
    // Face ID já ligado para esta conta neste aparelho continua ligado: um login novo aqui não o rebaixa.
    if(!op.restaurado){try{
      const salvo=await U.estado(),comBiometria=salvo?.userId===s.user.id&&salvo.modo!=='aparelho';
      if(comBiometria)await U.regravar(s.user.id,s.refresh_token);
      else if(op.manter)await U.guardar({userId:s.user.id,refreshToken:s.refresh_token,email:s.user.email||'',metodo});
      else await U.apagar();
    }catch(_){}}
    const expira=Number(s.expires_at)>0?Number(s.expires_at)*1000:Date.now()+Math.max(0,Number(s.expires_in)||0)*1000;
    try{await U.passar({userId:s.user.id,email:s.user.email||'',accessToken:s.access_token,refreshToken:s.refresh_token,expira});}
    catch(_){loginBusy=false;veu(false);return telaEntrada('Não foi possível abrir o Back-office. Tente de novo.');}
    location.replace(destino);
  }
  const AVISO_BO='Entre com a sua conta DASSH para abrir o Back-office.';
  // Quem é da equipe ganha o atalho dentro do app e entra no Back-office com a sessão já aberta.
  // É só o atalho: o acesso continua decidido no Back-office e no banco (talent_admin_membros + autenticador).
  async function entradaBackoffice(){
    const s=contaSessao;if(!s)return;
    if(s.equipe===undefined){
      s.equipe=false;
      try{const m=await nuvem('GET','/rest/v1/talent_admin_membros?select=papel&ativo=eq.true&user_id=eq.'+encodeURIComponent(s.user_id)+'&limit=1',undefined,s.access_token);s.equipe=Array.isArray(m)&&m.length>0;}
      catch(_){s.equipe=undefined;return;}
    }
    if(contaSessao!==s||!s.equipe)return;
    for(const ref of [$('#sair2'),$('#aparelho-ajustes')]){
      if(!ref||ref.parentElement.querySelector('.abrir-bo'))continue;
      const b=document.createElement('button');b.type='button';b.className=(ref.id==='sair2'?'linkbtn':'btn peq')+' abrir-bo';b.textContent='Abrir o Back-office';b.onclick=abrirBackoffice;ref.before(b);
    }
  }
  async function abrirBackoffice(){
    const s=contaSessao;if(!s)return;veu(true);
    if(!await renovarSessao()||contaSessao!==s){veu(false);return;}
    try{await window.TalentUnlock.passar({userId:s.user_id,email:s.email,accessToken:s.access_token,refreshToken:s.refresh_token,expira:s.expira});}
    catch(_){veu(false);return;}
    location.assign(new URL('../../backoffice/#/talent/visao',location.href).href);
  }
  // voltar do Back-office pelo botão do navegador não pode deixar o véu parado
  addEventListener('pageshow',e=>{if(e.persisted)veu(false);});
  // op: { manter, biometria, restaurado (veio do acesso salvo) }
  async function entrarComConta(s, metodo, op = {}) {
    if(!$('#veu'))veu(true);
    const destinoBo=voltaPendente();
    if(destinoBo)return irParaBackoffice(s,metodo,op,destinoBo);
    const U=window.TalentUnlock;
    let acesso;
    // as vagas já começam a descer junto com a verificação; só são usadas se a conta tiver acesso
    const pre=Promise.all([lerTodasVagas(s),lerResumo(s)]).catch(()=>null);
    try { acesso = await verificarAcesso(s); }
    catch (_) { loginBusy=false;veu(false); return telaEntrada('Não foi possível verificar o acesso à conta. Tente de novo.'); }
    if(acesso==='piloto'){
      await U.apagar();acessoSalvo=null;dentro=false;cloudVagas=null;cloudResumo=null;visaoCache=undefined;cloudError='';cloudAt='';window.TalentOps.clear();
      finalizarSessaoConta(s);try{if(metodo)localStorage.setItem(METODO_LS,metodo);}catch(_){}loginBusy=false;veu(false);
      return window.TalentPilot.start(raiz,contaSessao,nuvem,async()=>{const anterior=contaSessao;contaSessao=null;await sairDaNuvem(anterior);telaEntrada();});
    }
    if(acesso!=='assinante'){
      await sairDaNuvem(s);if(op.restaurado){await U.apagar();acessoSalvo=null;}
      loginBusy=false;veu(false);return telaEntrada('O acesso antecipado do Talent é por convite. Esta conta ainda não foi habilitada.');
    }
    finalizarSessaoConta(s);
    try{if(metodo)localStorage.setItem(METODO_LS,metodo);}catch(_){}
    if(!op.restaurado){
      try{if(op.manter)await U.guardar({userId:contaSessao.user_id,refreshToken:contaSessao.refresh_token,email:contaSessao.email,metodo});else await U.apagar();}catch(_){}
      acessoSalvo=await U.estado().catch(()=>null);
    }
    const sessao=contaSessao;
    await lerVagas(sessao,false,pre);
    if(contaSessao!==sessao)return;
    entrou(); retomarDestino();
    // Primeira entrada (ou configuração inicial pela metade): abre o onboarding por cima, sem atrasar a tela.
    if(window.TalentOnboarding)window.TalentOnboarding.talvez(sessao,nuvem,{aoTerminar:()=>{if(contaSessao===sessao&&perfilVisivel){sairPerfil();entrarPerfil();}}});
    carregarOperacaoDepois(sessao);
    if(op.manter&&op.biometria&&!op.restaurado&&temBiometria)oferecerBiometria();
  }
  // Acesso salvo: pede a biometria (se houver), troca o refresh token por uma sessão nova e guarda o token novo.
  async function entrarComDesbloqueio(){
    if(loginBusy)return;loginBusy=true;
    const U=window.TalentUnlock;let r;
    try{r=await U.desbloquear();}
    catch(e){
      loginBusy=false;veu(false);
      if(e.name==='NotAllowedError'||e.name==='AbortError')return telaEntrada('',U.nomeBiometria()+' cancelado. Toque de novo ou entre com sua conta.');
      await U.apagar();acessoSalvo=null;return telaEntrada('Não foi possível abrir o acesso salvo. Entre com sua conta.');
    }
    veu(true);
    let s;
    try{s=await nuvem('POST','/auth/v1/token?grant_type=refresh_token',{refresh_token:r.refreshToken});}
    catch(e){
      loginBusy=false;veu(false);
      if(e.status>=400&&e.status<500){await U.apagar();acessoSalvo=null;return telaEntrada('','O acesso salvo expirou. Entre com sua conta para ligar de novo.');}
      return telaFalha(e.message);
    }
    if(s?.user?.id!==r.userId||!s.refresh_token){await U.apagar();acessoSalvo=null;loginBusy=false;veu(false);return telaEntrada('A conta não é a mesma do acesso salvo. Entre de novo.');}
    try{await U.regravar(r.userId,s.refresh_token);}catch(_){}
    return entrarComConta(s,r.metodo||'',{restaurado:true});
  }
  let acessoSalvo=null,temBiometria=false;
  async function lerAparelho(){const U=window.TalentUnlock;[acessoSalvo,temBiometria]=await Promise.all([U.estado().catch(()=>null),U.suporte()]);}
  function textoAparelho(st){
    const nome=window.TalentUnlock.nomeBiometria();
    if(!st)return 'Este aparelho não guarda o acesso: você entra a cada abertura.';
    if(st.modo==='prf')return nome+(nome==='biometria'?' ligada. A chave que abre o acesso sai da própria ':' ligado. A chave que abre o acesso sai do próprio ')+nome+' e não fica guardada.';
    if(st.modo==='trava')return nome+' ligado como trava local. Este navegador não oferece a chave protegida, então a chave fica no aparelho, sem poder ser copiada.';
    return 'Conectado neste aparelho, sem '+nome+'. O acesso fica cifrado só aqui.';
  }
  function pintarAparelho(){
    const t=$('#aparelho-status');if(t)t.textContent=textoAparelho(acessoSalvo);
    const a=$('#aparelho-app-t');if(a){const m=acessoSalvo?.modo;a.textContent=m==='prf'||m==='trava'?window.TalentUnlock.nomeBiometria()+' ligado neste aparelho':m?'Conectado neste aparelho':'Acesso neste aparelho';}
  }
  async function ativarBiometria(){
    const U=window.TalentUnlock,s=contaSessao,nome=U.nomeBiometria();if(!s)return false;
    try{
      let metodo='';try{metodo=localStorage.getItem(METODO_LS)||'';}catch(_){}
      if(acessoSalvo?.modo==='prf'||acessoSalvo?.modo==='trava')await U.apagar();
      const modo=await U.ativarBiometria({userId:s.user_id,refreshToken:s.refresh_token,email:s.email,metodo});
      acessoSalvo=await U.estado().catch(()=>null);
      toast(modo==='prf'?nome+' ativado: o acesso abre só com a sua biometria.':nome+' ativado como trava local neste navegador.');
      return true;
    }catch(e){toast(e.name==='NotAllowedError'?'Ativação cancelada.':'Não foi possível ativar '+(nome==='biometria'?'a ':'o ')+nome+'.');return false;}
    finally{pintarAparelho();}
  }
  function dialogoCurto(html){
    const d=document.createElement('dialog');d.className='curta';d.innerHTML=html;document.body.append(d);
    d.addEventListener('close',()=>d.remove(),{once:true});d.addEventListener('click',e=>{if(e.target===d)d.close();});
    d.showModal();return d;
  }
  function oferecerBiometria(){
    const nome=esc(window.TalentUnlock.nomeBiometria());
    const d=dialogoCurto('<h2>Abrir o Talent com '+nome+'?</h2><p class="faint small">Na próxima vez, é só olhar para o aparelho. O acesso fica cifrado só aqui.</p><div class="linha-btn"><button type="button" class="btn ink" data-s>Ativar '+nome+'</button><button type="button" class="btn" data-n>Agora não</button></div>');
    d.querySelector('[data-n]').onclick=()=>d.close();
    d.querySelector('[data-s]').onclick=async()=>{d.close();await ativarBiometria();};
  }
  window.TalentAparelho=Object.freeze({ajustes:()=>abrirAjustesAparelho()});
  function abrirAjustesAparelho(){
    const U=window.TalentUnlock,nome=esc(U.nomeBiometria());
    const d=dialogoCurto('<h2>Acesso neste aparelho</h2><p class="small" id="aj-status"></p>'+
      '<label class="linha-ck"><input type="checkbox" id="aj-manter"> Manter conectado neste aparelho</label>'+
      (temBiometria?'<label class="linha-ck"><input type="checkbox" id="aj-bio"> Desbloquear com '+nome+'</label>':'<p class="faint small">'+nome+' indisponível neste navegador.</p>')+
      '<p class="faint small">Sair deste aparelho apaga o acesso salvo.</p><div class="linha-btn"><button type="button" class="btn" data-f>Fechar</button></div>');
    const manter=d.querySelector('#aj-manter'),bio=d.querySelector('#aj-bio');
    const pintar=()=>{const m=acessoSalvo?.modo;d.querySelector('#aj-status').textContent=textoAparelho(acessoSalvo);manter.checked=!!m;if(bio){bio.checked=m==='prf'||m==='trava';bio.disabled=!m;}pintarAparelho();};
    pintar();
    d.querySelector('[data-f]').onclick=()=>d.close();
    manter.onchange=async()=>{
      const s=contaSessao;if(!s)return;
      try{
        if(manter.checked){let metodo='';try{metodo=localStorage.getItem(METODO_LS)||'';}catch(_){}await U.guardar({userId:s.user_id,refreshToken:s.refresh_token,email:s.email,metodo});}
        else await U.apagar();
      }catch(_){toast('Não foi possível mudar o acesso deste aparelho.');}
      acessoSalvo=await U.estado().catch(()=>null);pintar();
    };
    if(bio)bio.onchange=async()=>{
      const s=contaSessao;if(!s)return;
      if(bio.checked)await ativarBiometria();
      else{try{let metodo='';try{metodo=localStorage.getItem(METODO_LS)||'';}catch(_){}await U.apagar();await U.guardar({userId:s.user_id,refreshToken:s.refresh_token,email:s.email,metodo});}catch(_){}acessoSalvo=await U.estado().catch(()=>null);}
      pintar();
    };
  }
  function ligarVer() {
    raiz.querySelectorAll('[data-ver]').forEach(b => b.onclick = () => { const i = document.getElementById(b.dataset.ver), v = i.type === 'password'; i.type = v ? 'text' : 'password'; b.textContent = v ? 'ocultar' : 'ver'; b.setAttribute('aria-pressed', v); });
  }

  // ---------- entrada: arte cheia em cima, formulário embaixo ----------
  const ETAPAS = ['Radar', 'Triagem', 'Aprovação', 'Candidatura', 'Retorno', 'Entrevista'];
  const ICONE_BIO = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2M9 9.5v1M15 9.5v1M12 9.5v3.5h-1M9.5 15.5a3.5 3.5 0 0 0 5 0"/></svg>';
  function telaEntrada(msg = '', aviso = '') {   // msg = erro (vermelho); aviso = informação neutra
    loginBusy=false;dentro=false;
    document.body.classList.remove('dentro','tm-mode','mobile-product','portal-product','mesa');
    const U=window.TalentUnlock,nomeBio=U.nomeBiometria();
    let ult=null,met=null;try{ult=localStorage.getItem(ULTIMO_LS);met=localStorage.getItem(METODO_LS);}catch(_){}
    const salvo=acessoSalvo,comBio=!!salvo&&(salvo.modo==='prf'||salvo.modo==='trava');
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
          ${comBio ? `<button type="button" class="btn ink grande bio-entrar" id="bio-entrar">${ICONE_BIO}Entrar com ${esc(nomeBio)}</button>
          <span class="selo-ultimo">último acesso usado: ${esc(nomeBio)}${salvo.email ? ' · ' + esc(salvo.email) : ''}</span>
          <div class="ou"><span>ou entre com a conta</span></div>`
          : ult ? `<span class="selo-ultimo">último acesso neste aparelho: ${esc(dataCurta(ult))}${met && NOME_METODO[met] ? ' · ' + esc(NOME_METODO[met]) : ''}</span>` : `<div class="faint">Entre com sua conta DASSH.</div>`}
          <div class="sociais">${social('google')}${social('github')}</div>
          <div class="ou"><span>ou</span></div>
          <form id="fe" class="sub-form" ${met === 'email' ? '' : 'hidden'} autocomplete="on">
            <label class="rot" for="email">E-mail</label>
            <input class="campo" id="email" type="email" name="email" autocomplete="username" inputmode="email" autocapitalize="none" required value="${esc(salvo?.email || '')}">
            <label class="rot" for="senha">Senha</label>
            <div class="campo-senha"><input class="campo" id="senha" type="password" name="password" autocomplete="current-password" required enterkeyhint="go">
              <button type="button" class="ver" data-ver="senha" aria-pressed="false">ver</button></div>
            <button class="btn ink grande" type="submit">Entrar</button>
          </form>
          <button type="button" class="btn fantasma" id="abre-email" ${met === 'email' ? 'hidden' : ''}>Entrar com e-mail e senha</button>
          <label class="linha-ck"><input type="checkbox" id="manter" checked> Manter conectado neste aparelho</label>
          ${temBiometria ? `<label class="linha-ck"><input type="checkbox" id="bio" ${comBio || !salvo ? 'checked' : ''}> Desbloquear com ${esc(nomeBio)}</label>
          <p class="nota-bio faint small">O acesso fica cifrado só neste aparelho. Onde o navegador não oferece a proteção completa, ${nomeBio==='biometria'?'a':'o'} ${esc(nomeBio)} funciona como trava local.</p>` : ''}
          ${aviso ? `<p class="aviso-login" role="status">${esc(aviso)}</p>` : ''}
          <div class="erro" id="erro" role="alert">${esc(msg)}</div>
        </div>
        <div class="rodape">Ao entrar você concorda com os <a href="../../termos/">Termos</a> e a <a href="../../privacidade/">Privacidade</a>. <a href="../">Conheça o Talent</a></div>
      </div>
    </main>`;
    sincronizar(); ligarVer();
    const erro = m => { loginBusy=false;veu(false); if($('#erro'))$('#erro').textContent = m; };
    const opcoes = () => ({ manter: $('#manter').checked, biometria: !!$('#bio')?.checked && $('#manter').checked });
    const bio = $('#bio'); if (bio) { const sync = () => { bio.disabled = !$('#manter').checked; }; $('#manter').onchange = sync; sync(); }
    if ($('#bio-entrar')) $('#bio-entrar').onclick = () => entrarComDesbloqueio();
    raiz.querySelectorAll('[data-prov]').forEach(b => b.onclick = () => irProvedor(b.dataset.prov).catch(e => erro(e.message)));
    $('#abre-email').onclick = () => { $('#fe').hidden = false; $('#abre-email').hidden = true; $('#email').focus(); };
    $('#fe').addEventListener('submit', async ev => {
      ev.preventDefault(); if(loginBusy)return;loginBusy=true;veu(true);
      try { const s = await nuvem('POST', '/auth/v1/token?grant_type=password', { email: $('#email').value.trim(), password: $('#senha').value }); await entrarComConta(s, 'email', opcoes()); }
      catch (e) { erro(e.message); }
    });
  }

  function telaFalha(msg) {
    veu(false);
    raiz.innerHTML = `<div class="falha"><img class="pulsa" src="../marca/simbolo.svg" alt="" width="64" height="64"><h1 style="font-size:26px">Sem conexão com os dados</h1>
      <p class="faint">${esc(msg)}</p><button class="btn ink" id="denovo">Tentar de novo</button></div>`;
    sincronizar();
    $('#denovo').onclick = iniciar;
  }

  function entrou() {
    dentro=true;
    mobileFilter='todas';mobilePage=0;mobileQuery='';
    try{localStorage.setItem(ULTIMO_LS, new Date().toISOString());}catch(_){}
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
      situacao:Numeros.situacao(v),rotulo:classe==='em_aberto'?Numeros.tituloSituacao(v):window.TalentOps.statusLabel({status:v.status,classe}),data_inscricao:v.data_inscricao||'',data_hora_inscricao:v.data_inscricao||'',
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
    document.querySelectorAll('[data-total-vagas]').forEach(el=>{const x=n?n[el.dataset.totalVagas]:null;el.textContent=x==null?'—':x;});
    document.querySelectorAll('[data-resumo-linha]').forEach(el=>{el.textContent=linhaResumo(n);});
    const status=$('#status-numeros');
    if(status)status.textContent=cloudError||(n?'Atualizado às '+formatTime(cloudAt)+' (Brasília).':'Entre com sua conta para ver as vagas.');
  }

  // ---------- ficha completa da vaga ----------
  function textoInscricao(v){return v.classe==='enviada'?(v.data_inscricao?'Inscrição em '+horaBrasilia(v.data_inscricao):'Data da inscrição não informada'):v.classe==='descartada'?'Descartada sem inscrição':'Ainda sem inscrição';}
  function abrirFicha(chave){const o=opcoesFicha(chave);if(o)window.TalentFicha.abrir(o);}
  function opcoesFicha(chave){
    const bruta=(cloudVagas||[]).find(x=>x.chave===chave);
    if(!bruta){toast('Vaga não encontrada. Atualize a lista.');return null;}
    const v=vagaDaFonte(bruta);
    return {vaga:v,esc,tagClasse:tagClasse(v),inscricao:textoInscricao(v),sincronizar,
      // As linhas do diário da vaga só completam a ficha do banco (pendências, recibo, dados antigos).
      carregar:async()=>{
        const origens=(Array.isArray(bruta.origens)?bruta.origens:[]).filter(Boolean).slice(0,20);
        let linhas=[];
        if(origens.length&&contaSessao){
          try{
            await renovarSessao();
            const lista=origens.map(o=>'"'+String(o).replace(/["\\]/g,m=>'\\'+m)+'"').join(',');
            linhas=await nuvem('GET','/rest/v1/talent_cloud_registros?select=source_key,status,evidencia_url,dados,updated_at&source_key=in.('+encodeURIComponent(lista)+')&order=updated_at.desc&limit=20',undefined,contaSessao.access_token);
          }catch(_){linhas=[];}
        }
        const f=window.TalentFicha.montar(bruta,Array.isArray(linhas)?linhas:[]);
        f.extras=extrasEvidencia(Array.isArray(linhas)?linhas:[]);
        return f;
      },
      print:verPrintConfirmacao,
      evidencia:f=>{const c=f.campos;abrirEvidencia({...v,local:c.local,modalidade:c.modalidade,jornada:c.jornada,salario_anunciado:c.salario_anunciado,
        pretensao:c.pretensao_enviada,regime:c.regime,etapa:c.etapa,atividades:c.funcoes,tipo_evidencia:c.recibo_url?'Comprovante do portal registrado no Talent':'',recibo_url:c.recibo_url,...(f.extras||{})});}};
  }

  // ---------- cartão de evidência (imagem gerada no aparelho) ----------
  function dataInscricao(c) {
    if (classeVaga(c) === 'enviada') return (c.data_inscricao ? horaBrasilia(c.data_inscricao) : '') || 'Data de inscrição não confirmada';
    return classeVaga(c) === 'em_aberto' ? 'Sem inscrição' : 'Não enviada';
  }

  // Protocolo e confirmação gravados pelo robô no diário (dados.protocolo, confirmacao...). Só texto curto e seguro.
  function extrasEvidencia(linhas) {
    const t = x => typeof x === 'string' && x.trim() ? x.trim().slice(0, 200) : typeof x === 'number' ? String(x) : '';
    const out = {};
    for (const r of linhas) {
      const d = r && r.dados && typeof r.dados === 'object' ? r.dados : {};
      out.protocolo = out.protocolo || t(d.protocolo);
      const cap = t(d.evidencia_captura);
      out.captura = out.captura || (/^talent-executor\/evidencias\/[A-Za-z0-9._\/-]+\.png$/.test(cap) && !cap.includes('..') ? cap : '');
      out.confirmacao = out.confirmacao || t(d.confirmacao_portal) || t(d.confirmacao) || t(d.comprovante_texto);
    }
    return out;
  }

  // Print da confirmação do portal: URL assinada curta (60 s) pedida com o token do titular; a imagem vira blob local.
  async function verPrintConfirmacao(caminho, botao) {
    if (!contaSessao || !caminho) return;
    const rotulo = botao ? botao.textContent : '';
    if (botao) { botao.disabled = true; botao.textContent = 'Abrindo o print…'; }
    try {
      await renovarSessao();
      const r = await nuvem('POST', '/storage/v1/object/sign/' + caminho, { expiresIn: 60 }, contaSessao.access_token);
      const rel = r && r.signedURL; if (!rel) throw new Error('sem url');
      const resp = await fetch(NUVEM + '/storage/v1' + rel, { cache: 'no-store' });
      if (!resp.ok) throw new Error('leitura');
      const url = URL.createObjectURL(await resp.blob());
      const d = document.createElement('dialog'); d.className = 'card'; d.style.cssText = 'max-width:min(94vw,640px);width:100%;border:0;max-height:90vh;overflow:auto';
      d.innerHTML = '<h2>Print da confirmação do portal</h2><img alt="Print da tela de confirmação do portal" style="width:100%;border-radius:12px"><p><button class="btn" type="button">Fechar</button></p>';
      d.querySelector('img').src = url; d.querySelector('button').onclick = () => d.close();
      d.addEventListener('close', () => { URL.revokeObjectURL(url); d.remove(); }, { once: true });
      document.body.append(d); d.showModal();
    } catch (_) { toast('Não foi possível abrir o print agora. Tente de novo.'); }
    finally { if (botao) { botao.disabled = false; botao.textContent = rotulo; } }
  }

  // Nome do titular: conta (login) primeiro; depois o perfil guardado. Nunca digitado e nunca trava.
  let nomePerfilCache = '';
  async function nomeDoTitular(c) {
    const direto = String(c.candidato_nome || contaSessao?.nome || nomePerfilCache || '').trim();
    if (direto) return direto;
    if (!contaSessao) return '';
    try {
      const a = await Promise.race([
        nuvem('GET', '/rest/v1/talent_perfil_revisoes?select=nome&order=criado_em.desc,revisao.desc&limit=1', undefined, contaSessao.access_token),
        new Promise((_, no) => setTimeout(() => no(new Error('tempo')), 3000))]);
      nomePerfilCache = String(Array.isArray(a) && a[0] && a[0].nome || '').trim();
    } catch (_) {}
    return nomePerfilCache;
  }

  // Só entram na imagem os dados que existem para a inscrição; nada é digitado e nada vira "—".
  function camposEvidencia(c, nome) {
    const v = (...xs) => xs.find(x => typeof x === 'string' && x.trim() || typeof x === 'number' && Number.isFinite(x)) ?? '';
    const enviada = classeVaga(c) === 'enviada';
    const link = x => { try { const u = new URL(String(x || '')); return /^https:$/.test(u.protocol) ? u.host + u.pathname.replace(/\/$/, '') : ''; } catch (_) { return ''; } };
    const pretBase = [v(c.pretensao), !c.pretensao && c.pretensao_brl_mes ? Number(c.pretensao_brl_mes).toLocaleString('pt-BR',{style:'currency',currency:'BRL'})+' / mês' : ''].filter(Boolean).join(' · ');
    const pret = pretBase ? [pretBase, v(c.regime)].filter(Boolean).join(' · ') : '';
    const lista = [
      ['CANDIDATO', v(nome)],
      ['DATA E HORA DA INSCRIÇÃO', enviada ? (c.data_inscricao ? horaBrasilia(c.data_inscricao) : '') : ''],
      ['PORTAL', v(c.portal, c.plataforma)],
      ['IDENTIFICADORES', [v(c.id_vaga) && 'Vaga '+c.id_vaga, v(c.id_candidatura) && 'Inscrição '+c.id_candidatura].filter(Boolean).join(' · ')],
      ['PROTOCOLO', v(c.protocolo)],
      ['CONFIRMAÇÃO DO PORTAL', v(c.confirmacao)],
      ['LINK DA INSCRIÇÃO', link(c.recibo_url)],
      ['COMPROVANTE', c.captura ? 'Print da confirmação guardado no Talent' : ''],
      ['SITUAÇÃO', v(c.etapa, c.situacao, c.rotulo) || (enviada ? '' : dataInscricao(c))],
      ['LOCAL / MODALIDADE / JORNADA', [v(c.local), v(c.modalidade), v(c.jornada, c.horario)].filter(Boolean).join(' · ')],
      ['SALÁRIO OFERECIDO PELA EMPRESA', v(c.salario_anunciado, c.remuneracao_oficial, c.faixa_salarial, c.remuneracao_anunciada) || 'Não registrado'],
      ['PRETENSÃO QUE ENVIAMOS', (/^n[aã]o (solicitada|foi pedida)/i.test(pretBase) ? 'Não foi pedida no formulário' : pret) || 'Não registrada'],
      ['ATIVIDADES DA VAGA', v(c.atividades, c.descricao_resumida, c.resumo_vaga)]
    ].filter(x => x[1]);
    return {
      titulo: enviada ? 'Candidatura enviada' : 'Resumo da vaga',
      status: enviada ? 'ENVIO REGISTRADO NO TALENT' : 'ENVIO NÃO COMPROVADO',
      empresa: v(c.empresa) || 'Empresa não informada',
      vaga: v(c.vaga) || 'Vaga não informada',
      campos: lista,
      rodape: 'Resumo gerado pelo DASSH Talent a partir dos dados guardados da inscrição. Não substitui o recibo oficial do portal.'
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
    dialog.innerHTML='<h2>Evidência</h2><p id="ev-status" aria-live="polite" class="faint">Preparando a evidência com os dados da inscrição…</p><div id="ev-esq" style="height:min(60vh,420px);border-radius:12px;background:var(--line,#e8e8e8);animation:ev-bat var(--batida,1.6s) ease-in-out infinite"></div><img id="ev-previa" alt="Prévia do cartão de evidência" hidden style="width:100%;border-radius:12px"><p id="ev-acoes" hidden><button class="btn ink" id="ev-share">Compartilhar</button> <button class="btn" id="ev-save">Salvar PNG</button> <button class="btn" id="ev-copy">Copiar imagem</button></p><p><button class="btn" id="ev-fechar">Fechar</button></p><style>@keyframes ev-bat{50%{opacity:.5}}@media (prefers-reduced-motion:reduce){#ev-esq{animation:none!important}}</style>';
    document.body.append(dialog);
    const el=id=>dialog.querySelector('#'+id);
    let blob=null,url=null,vivo=true;
    dialog.addEventListener('close',()=>{vivo=false;if(url)URL.revokeObjectURL(url);dialog.remove();},{once:true});
    el('ev-fechar').onclick=()=>dialog.close();
    (async()=>{
      try{
        const nome=await nomeDoTitular(c);
        blob=await gerarImagemEvidencia(c,nome);
        if(!vivo)return;
        url=URL.createObjectURL(blob);el('ev-previa').src=url;el('ev-previa').hidden=false;el('ev-esq').hidden=true;el('ev-acoes').hidden=false;
        el('ev-status').textContent='Evidência pronta. Escolha como compartilhar.';
      }catch(e){if(vivo){el('ev-esq').hidden=true;el('ev-status').textContent='Não foi possível gerar a imagem com a identidade oficial. Confira a conexão e feche e abra de novo.';}}
    })();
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
    const texto = !habilitado ? 'Contador de novidades desativado neste aparelho.' : n + (n === 1 ? ' inscrição nova desde a última leitura' : ' inscrições novas desde a última leitura');
    if (el.textContent !== texto) el.textContent = texto;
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
    const mesa=modoMesa();
    document.body.classList.add('dentro');document.body.classList.toggle('mobile-product',modoApp());document.body.classList.toggle('portal-product',!modoApp()&&!mesa);document.body.classList.toggle('mesa',mesa);
    document.body.classList.toggle('tm-mode',matchVisivel);
    if(mesa)return montarMesa(matchPane,perfilPane);
    const n = numeros(), v = k => n ? n[k] : '—';
    raiz.innerHTML = `
    <header class="topo"><div class="cont">
      <a class="marca" href="#inicio" aria-label="DASSH Talent – início"><img class="pulsa" src="../marca/simbolo.svg" alt=""><span>DASSH<small>TALENT</small></span></a>
      <span class="esp"></span>
      <span class="selo" id="selo"><i></i><span id="selo-t"></span></span>
      <button class="btn peq view-toggle" id="view-toggle" title="Alternar experiência">${modoApp()?'Portal':'App'}</button>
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
      <h3 class="sub-kpis">Em aberto, por dono</h3>
      <div class="kpis kpis-dono">${Numeros.SITUACOES.map(s=>`<div class="kpi" title="${esc(s.dica)}"><b data-total-vagas="${s.conta}">${v(s.conta)??'—'}</b><span>${esc(s.titulo)}</span></div>`).join('')}</div>
      <h3 class="sub-kpis">Na esteira <small>ainda não contam nos números acima</small></h3>
      <div class="kpis kpis-esteira">
        <div class="kpi" title="Vagas liberadas pelo Analista; o robô se inscreve nos horários"><b data-total-vagas="esteira_fila">${v('esteira_fila')??'—'}</b><span>na fila do robô</span></div>
        <div class="kpi" title="Vagas esperando você dizer quero ou não quero"><b data-total-vagas="esteira_match">${v('esteira_match')??'—'}</b><span>no Match</span></div>
        <div class="kpi" title="Vagas paradas por uma resposta sua; responda em Fazer"><b data-fazer-vagas>${cloudResumo?.vagas_esperando??'—'}</b><span>esperando você</span></div>
      </div>
      <p class="faint small portal-only explica-numeros">Uma vaga entra nos números quando o Talent registra uma inscrição, uma tentativa ou um descarte com motivo. Radar, fila do robô e Match ainda não contam.</p>
      </section>
      <section class="card" id="operacao"></section>
      <section class="card" id="novidades"><h2>Novidades no Talent</h2><p id="novidades-status" role="status" aria-live="polite"></p><button class="btn peq" id="novidades-ativar">Ativar contador neste aparelho</button> <button class="btn peq" id="novidades-lidas" hidden>Marcar como vistas</button><p class="faint small">Novas inscrições aparecem aqui. O selo do ícone acompanha perguntas pendentes enquanto o Talent está aberto.</p><h3>Notificações</h3><button class="btn peq" type="button" id="notificacoes-ativar" hidden>Ativar notificações</button><p class="faint small" id="notificacoes-status" role="status"></p><h3>Acesso neste aparelho</h3><p class="small" id="aparelho-status"></p><button class="btn peq" type="button" id="aparelho-ajustes">Ajustar</button></section>
      <div class="grade" data-app-screen="fazer">
        <section class="card" id="fazer"><h1 class="app-only">Fazer</h1><div id="perguntas-nuvem"></div><div class="legacy-actions"><hr><h2>Próximos passos das vagas</h2><p class="small faint">Toque numa vaga para ver a ficha completa.</p><div id="acoes"></div></div></section>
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
      <section class="card portal-only" id="por-dia"><h2>Candidaturas por dia</h2><div class="barras" id="barras"></div><div class="faint small" style="margin-top:8px">inscrições nos últimos dias com envio</div></section>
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
    window.TalentQuestions.mount($('#perguntas-nuvem'),contaSessao,nuvem,()=>pedirConta(false),()=>cloudVagas,()=>cloudResumo?.vagas_esperando);
    raiz.querySelectorAll('.abas a').forEach(a=>a.onclick=e=>{
      if(perfilVisivel&&a.dataset.s==='perfil'){e.preventDefault();window.TalentProfile.home();return;}
      if(!modoApp()&&perfilVisivel&&!window.TalentProfile.canLeave()){e.preventDefault();return;}
      if(modoApp()){e.preventDefault();irApp('#'+a.dataset.s);return;}if(a.dataset.s==='match'){e.preventDefault();entrarMatch();}else if(a.dataset.s==='perfil'){e.preventDefault();entrarPerfil();}else{if(matchVisivel)sairMatch();if(perfilVisivel)sairPerfil();}});
    if(matchVisivel||perfilVisivel)raiz.querySelectorAll('.abas a').forEach(a=>a.dataset.s===(matchVisivel?'match':'perfil')?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current'));
    const marca=$('.topo .marca');if(marca)marca.onclick=e=>{if(!modoApp()&&perfilVisivel&&!window.TalentProfile.canLeave()){e.preventDefault();return;}if(modoApp()){e.preventDefault();irApp('#inicio');return;}if(matchVisivel)sairMatch();if(perfilVisivel)sairPerfil();};
    const sair = sairConta;
    $('#perfil-topo').onclick=entrarPerfil;
    if($('#aparelho-ajustes'))$('#aparelho-ajustes').onclick=abrirAjustesAparelho;if($('#aparelho-app'))$('#aparelho-app').onclick=abrirAjustesAparelho;pintarAparelho();
    entradaBackoffice();
    $('#sair').onclick = sair; $('#sair2').onclick = sair;
    $('#csv').onclick = baixarCSV;
    raiz.querySelectorAll('.chip').forEach(b => b.onclick = () => { filtro = b.dataset.f; limite = 15; raiz.querySelectorAll('.chip').forEach(x => x.setAttribute('aria-pressed', x === b)); pintarLista(); });
    let t; $('#busca').addEventListener('input', e => { clearTimeout(t); t = setTimeout(() => { busca = e.target.value; limite = 15; pintarLista(); }, 180); });
    sincronizar();
  }

  async function sairConta(){ sessionStorage.removeItem(MATCH_INTENT); window.TalentOnboarding?.fechar(true); const s=contaSessao;contaSessao=null;window.TalentMatch.stop();window.TalentProfile.clear();window.TalentQuestions.clear(true);matchVisivel=false;perfilVisivel=false;if(s)await sairDaNuvem(s); await window.TalentUnlock.apagar(); acessoSalvo=null; limparContador(); cloudVagas = null; cloudResumo = null; cloudError = ''; cloudAt = ''; visaoCache=undefined; window.TalentOps.clear(); dentro = false; document.body.classList.remove('mesa'); telaEntrada(); }

  // ---------- mesa de trabalho (computador ≥ 1100 px) ----------
  function telaMesa(hash){return ({'#fazer':'fazer','#cands':'cands','#operacao':'operacao','#ativ-sec':'inicio'})[hash]||'inicio';}
  function ctxMesa(){
    return {esc,linkSeguro,diaBrasilia,sincronizar,numeros,Numeros,filtros:FILTROS,tagClasse,fichaDe,
      linhas:()=>visaoVagas().rows,vagasBrutas:()=>cloudVagas||[],versao:()=>dadosVersao,eventos:()=>cloudEventos,
      tiposTitular:TIPOS_TITULAR,nomeTipo,textoEvento,ops:()=>window.TalentOps,conta:()=>!!contaSessao,erro:()=>cloudError,
      painelFicha:(host,chave,fechar)=>{const o=opcoesFicha(chave);if(!o)return false;o.fechar=fechar;window.TalentFicha.painel(host,o);return true;},
      ir:irMesa};
  }
  // A navegação nasce uma vez; trocar de seção troca só o conteúdo.
  function irMesa(s){
    if(s==='match'){entrarMatch();return;}
    if(s==='perfil'){entrarPerfil();return;}
    if(perfilVisivel&&!window.TalentProfile.canLeave())return;
    const hash='#'+s;if(location.hash!==hash)history.pushState(null,'',location.pathname+location.search+hash);
    if(matchVisivel)sairMatch();if(perfilVisivel)sairPerfil();
    window.TalentMesa.secao(s);
  }
  function montarMesa(matchPane,perfilPane){
    if(abasObserver){abasObserver.disconnect();abasObserver=null;}
    window.TalentMesa.montar(raiz,ctxMesa());
    if(matchPane){$('#match-view').replaceWith(matchPane);matchPane.classList.add('mesa-pane');matchPane.hidden=!matchVisivel;}
    if(perfilPane){$('#perfil-view').replaceWith(perfilPane);perfilPane.classList.add('mesa-pane');perfilPane.hidden=!perfilVisivel;}
    $('#conteudo').hidden=matchVisivel||perfilVisivel;
    pintarNumeros();selo();atualizarContador();configurarNotificacoes();pintarAparelho();
    $('#atualizar-vivo').onclick=()=>atualizarNuvem(false);
    $('#view-toggle').onclick=mudarModo;
    $('#sair').onclick=sairConta;
    $('#csv').onclick=baixarCSV;
    $('#aparelho-ajustes').onclick=abrirAjustesAparelho;entradaBackoffice();
    window.TalentQuestions.mount($('#perguntas-nuvem'),contaSessao,nuvem,()=>pedirConta(false),()=>cloudVagas,()=>cloudResumo?.vagas_esperando);
    raiz.querySelectorAll('.abas a').forEach(a=>a.onclick=e=>{e.preventDefault();if(perfilVisivel&&a.dataset.s==='perfil'){window.TalentProfile.home();return;}irMesa(a.dataset.s);});
    const marca=$('.topo .marca');if(marca)marca.onclick=e=>{e.preventDefault();irMesa('inicio');};
    if(matchVisivel||perfilVisivel)raiz.querySelectorAll('.abas a').forEach(a=>a.dataset.s===(matchVisivel?'match':'perfil')?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current'));
    else window.TalentMesa.secao(telaMesa(location.hash));
    sincronizar();
  }
  // Cruzar 1100 px remonta o layout (o Match e o Perfil abertos são preservados).
  mqMesa.addEventListener('change',()=>{if(dentro&&!modoApp()&&$('#match-view')){montar();if(!matchVisivel&&!perfilVisivel&&!modoMesa()){const el=document.getElementById(location.hash.slice(1));if(el)el.scrollIntoView();}}});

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

  function fichaDe(chave){const v=(cloudVagas||[]).find(x=>x.chave===chave);return v&&v.ficha&&typeof v.ficha==='object'?v.ficha:{};}
  function linhaVaga(v,extra){return `<div class="pr" data-ficha="${esc(v.chave)}" tabindex="0" role="button"><div><b>${esc(v.empresa)}</b><div class="faint">${esc(v.vaga)}</div>${extra}</div><div style="text-align:right"><span class="tag ${tagClasse(v)}">${esc(v.rotulo)}</span></div></div>`;}
  const recentes=(a,b)=>String(b.atualizada_em||'').localeCompare(String(a.atualizada_em||''));
  function pintarAcoes() {
    const el=$('#acoes');if(!el)return;
    const l=visaoVagas().rows.filter(v=>v.classe!=='descartada'&&v.status!=='enviada_e_encerrada'&&fichaDe(v.chave).proximo_passo).sort(recentes).slice(0,8);
    el.innerHTML=l.length?l.map(v=>linhaVaga(v,`<p class="small">${esc(fichaDe(v.chave).proximo_passo)}</p>`)).join(''):'<div class="faint">Nada pendente com você. Os agentes seguem trabalhando.</div>';
  }
  function pintarProc() {
    const el=$('#proc');if(!el)return;
    const l=visaoVagas().rows.filter(v=>v.classe==='enviada'&&v.status!=='enviada_e_encerrada'&&fichaDe(v.chave).etapa).sort(recentes).slice(0,12);
    el.innerHTML=l.length?l.map(v=>linhaVaga(v,`<div class="faint">${esc(fichaDe(v.chave).etapa)}</div>`)).join(''):'<div class="vazio">Nenhum processo avançou ainda. Quando avançar, aparece aqui.</div>';
  }

  function filtrar() { return filtrarVagas(filtro, busca); }

  function pintarLista() {
    const l = filtrar(), vis = l.slice(0, limite);
    $('#lista').innerHTML = l.length ? `<table><thead><tr><th>Empresa e vaga</th><th>Situação</th><th class="so-largo">Portal</th><th class="so-largo">Data da inscrição</th></tr></thead><tbody>
      ${vis.map((c, i) => `<tr class="linha" data-ficha="${esc(c.chave)}" tabindex="0"><td><b>${esc(c.empresa)}</b><div class="faint">${esc(c.vaga)}</div><div class="faint mono so-estreito">${esc(c.portal)} · ${esc(dataInscricao(c))}</div><button type="button" class="btn peq" style="margin-top:8px" data-ev="${i}">Gerar evidência</button></td>
        <td><span class="tag ${tagClasse(c)}">${esc(c.rotulo)}</span></td><td class="so-largo faint">${esc(c.portal)}</td>
        <td class="so-largo faint mono">${esc(dataInscricao(c))}</td></tr>`).join('')}
      </tbody></table>${l.length > limite ? `<button class="btn mais" id="mais">Mostrar mais (${l.length - limite})</button>` : ''}`
      : '<div class="vazio">Nenhuma vaga com esse filtro.</div>';
    raiz.querySelectorAll('[data-ev]').forEach(b => { b.onkeydown = e => e.stopPropagation(); b.onclick = e => { e.stopPropagation(); abrirEvidencia(vis[Number(b.dataset.ev)]); }; });
    const m = $('#mais'); if (m) m.onclick = () => { limite += 25; pintarLista(); };
  }

  const TIPOS_TITULAR=new Set(['envio','envio_confirmado','etapa_verificada','formulario_pendente','anuncio_encerrado','tentativa_formulario','verificacao','checagem_portal']);
  const NOME_TIPO={envio:'inscrição enviada',envio_confirmado:'inscrição confirmada',etapa_verificada:'etapa conferida',formulario_pendente:'formulário pendente',
    anuncio_encerrado:'anúncio encerrado',tentativa_formulario:'tentativa no formulário',verificacao:'verificação',checagem_portal:'checagem no portal',conferencia_rodada:'rodada de conferência'};
  const nomeTipo=t=>NOME_TIPO[t]||String(t||'').replace(/_/g,' ');
  const textoEvento=d=>[d.detalhe,d.resultado,d.etapa,d.pendencia,d.bloqueio_envio,d.proximo_passo].find(x=>typeof x==='string'&&x.trim())||'';
  function pintarAtiv() {
    const el=$('#ativ');if(!el)return;
    if(!cloudEventos){el.innerHTML='<li class="faint">'+(contaSessao?'Atividade indisponível agora.':'Entre para ver a atividade.')+'</li>';return;}
    const porOrigem=new Map();for(const v of cloudVagas||[])for(const o of v.origens||[])porOrigem.set(o,v);
    const a=cloudEventos.filter(e=>TIPOS_TITULAR.has(e.tipo)).slice(0,12);
    el.innerHTML=a.length?a.map(e=>{const d=e.dados||{},quem=d.empresa||porOrigem.get(e.source_key)?.empresa||'',t=textoEvento(d);
      return `<li><time>${esc(dataCurta(e.created_at))}</time><span>${quem?'<b>'+esc(quem)+'</b> · ':''}${esc(nomeTipo(e.tipo))}${t?` — <span class="faint">${esc(t.slice(0,140))}</span>`:''}</span></li>`;}).join(''):'<li class="faint">Sem atividade recente.</li>';
  }

  // O antigo modo Fundador saiu do app (16/12): portais, esteira e diário dos agentes ficam para o back-office.
  function pintarFund() {
    const el=$('#barras');if(!el)return;
    const rows = visaoVagas().rows.filter(r => r.classe === 'enviada'), s = Numeros.porDia(rows, diaBrasilia, 14);
    const mx = Math.max(1, ...s.map(x => x.n));
    el.innerHTML = s.map(x => `<div style="height:${Math.round(100 * x.n / mx)}%" title="${esc(x.d)}: ${esc(x.n)}"><span>${esc(x.n)}</span></div>`).join('') || '<p class="faint small">Sem inscrições com data.</p>';
  }

  function selo() {
    const el = $('#selo'), t = $('#selo-t'); if (!el || !t) return;
    if (!cloudAt) { el.classList.add('velho'); t.textContent = contaSessao ? 'Consultando…' : 'Sem sessão'; el.title = ''; return; }
    el.classList.toggle('velho', !!cloudError || Date.now() - Date.parse(cloudAt) > 90000);
    t.textContent = cloudError ? 'Atualização pendente' : 'Atualizado ' + haQuanto(cloudAt);
    el.title = 'Última consulta: ' + horaBrasilia(cloudAt);
  }

  async function iniciar() {
    if(['#match','#perfil','#fazer','#operacao','#cands'].includes(location.hash)){sessionStorage.setItem(MATCH_INTENT,location.hash);history.replaceState(null,'',location.pathname+location.search);}
    // Limpeza da versão antiga (arquivo cifrado): link com #k=, senha da versão 1, método "chave" e o cofre da chave do painel.
    if(/(^#|&)k=/.test(location.hash))history.replaceState(null,'',location.pathname+location.search);
    try{localStorage.removeItem('dassh-talent:k');if(localStorage.getItem(METODO_LS)==='chave')localStorage.removeItem(METODO_LS);}catch(_){}
    try{indexedDB.deleteDatabase('dassh-talent');}catch(_){}
    try{localStorage.removeItem(MODO_LS);}catch(_){}
    lerPedidoVolta();
    await lerAparelho();
    const volta = await voltaDoProvedor();
    if (volta) return volta.sessao ? entrarComConta(volta.sessao, volta.metodo, { manter: volta.manter, biometria: volta.biometria }) : telaEntrada(volta.erro);
    if (acessoSalvo?.modo === 'aparelho') { veu(true); return entrarComDesbloqueio(); }
    telaEntrada('', voltaPendente() ? AVISO_BO : '');
  }

  // Toque numa vaga (Início, Candidaturas, tabela do portal, listas) abre a ficha completa.
  raiz.addEventListener('click', e => {
    const t = e.target; if (!(t instanceof Element)) return;
    if (t.closest('a[href],summary,[data-ev],input,select,textarea')) return;
    const el = t.closest('[data-ficha]'); if (!el || !raiz.contains(el)) return;
    e.preventDefault(); abrirFicha(el.dataset.ficha);
  });
  raiz.addEventListener('keydown', e => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    const el = e.target instanceof Element && e.target.matches('[data-ficha]') ? e.target : null;
    if (!el || el.tagName === 'BUTTON') return;
    e.preventDefault(); abrirFicha(el.dataset.ficha);
  });

  if ('serviceWorker' in navigator && isSecureContext) {
    navigator.serviceWorker.register('sw.js').then(reg=>reg.getNotifications({tag:'talent-teste-local'})).then(ns=>ns.forEach(n=>n.close())).catch(() => {});
    navigator.serviceWorker.addEventListener('message',e=>{if(e.data?.type==='talent-notification-open-fazer'&&dentro&&document.getElementById('fazer')){location.hash='#fazer';navegarHash();if(!modoApp())document.getElementById('fazer').scrollIntoView();}});
  }
  setInterval(()=>atualizarNuvem(true),30000);
  setInterval(()=>{if(!document.hidden&&contaSessao)renovarSessao();},60000);
  document.addEventListener('visibilitychange', async () => { if (!document.hidden){if(contaSessao){await renovarSessao();await atualizarNuvem(true);}} });
  iniciar();
})();
