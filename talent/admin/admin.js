const NUVEM = 'https://hxrdhetvrejiyrfdcfjo.supabase.co', NUVEM_CHAVE = 'sb_publishable_v8iFSJ-BblooLQidj2XXyw_iQ63m5GR';
const root=document.getElementById('root'),actions=document.getElementById('actions');
let session=null,last=null,busy=false,tab='overview',generation=0;
const n=(t,v,c)=>{const e=document.createElement(t);if(v!=null)e.textContent=String(v);if(c)e.className=c;return e};
const button=(v,cb,c)=>{const e=n('button',v,c);e.type='button';e.onclick=cb;return e};
const dt=v=>v&&!isNaN(Date.parse(v))?new Date(v).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo'}):'Não registrado';
const num=v=>v==null?'Não medido':Number(v).toLocaleString('pt-BR',{maximumFractionDigits:4});
const usd=v=>v==null?'Não aferido':Number(v).toLocaleString('pt-BR',{style:'currency',currency:'USD',maximumFractionDigits:6});
async function api(method,path,body,token){const r=await fetch(NUVEM+path,{method,cache:'no-store',headers:{apikey:NUVEM_CHAVE,Authorization:'Bearer '+(token||NUVEM_CHAVE),'Content-Type':'application/json'},body:body===undefined?undefined:JSON.stringify(body)}).catch(()=>{throw Error('Sem conexão com a internet ou com o servidor')});if(!r.ok){const e=Error(r.status===401||r.status===403?'Acesso recusado ou sessão vencida':'O servidor respondeu com erro '+r.status);e.status=r.status;throw e}const t=await r.text();return t?JSON.parse(t):null;}
const exp=s=>Number(s.expires_at)>0?Number(s.expires_at)*1000:Date.now()+Number(s.expires_in||0)*1000;
const b64=b=>btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
async function logout(){const old=session;session=null;last=null;generation++;login();if(old)try{await api('POST','/auth/v1/logout?scope=local',{},old.access_token)}catch(_){}}
function login(message=''){shell=null;root.replaceChildren();actions.replaceChildren();const box=n('section',null,'login'),em=n('input'),pw=n('input'),l1=n('label','E-mail'),l2=n('label','Senha'),msg=n('p',message,'msg');em.type='email';em.autocomplete='username';pw.type='password';pw.autocomplete='current-password';l1.append(em);l2.append(pw);const enter=button('Entrar',async()=>{if(busy||!em.value||!pw.value)return;busy=true;enter.disabled=true;try{const s=await api('POST','/auth/v1/token?grant_type=password',{email:em.value.trim(),password:pw.value});pw.value='';await adopt(s);}catch(_){pw.value='';login('Não foi possível autenticar ou confirmar o acesso.');}finally{busy=false;enter.disabled=false;}},'primary');const google=button('Entrar com Google',async()=>{if(busy)return;busy=true;try{const v=b64(crypto.getRandomValues(new Uint8Array(48)));const c=b64(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(v)));sessionStorage.setItem('talent-admin-pkce',v);location.href=NUVEM+'/auth/v1/authorize?'+new URLSearchParams({provider:'google',redirect_to:location.origin+location.pathname,code_challenge:c,code_challenge_method:'s256'});}catch(_){busy=false;msg.textContent='Login externo indisponível.';}});pw.addEventListener('keydown',e=>{if(e.key==='Enter')enter.click()});box.append(n('h1','Acesso administrativo'),n('p','Somente equipe autorizada. Segundo fator obrigatório.','faint'),l1,l2,enter,n('p','ou','small faint'),google,msg);root.append(box)}
async function adopt(s){if(!s?.access_token||!s?.user?.id||exp(s)<=Date.now())throw Error();const m=await api('GET','/rest/v1/talent_admin_membros?select=papel,ativo&ativo=eq.true&limit=1',undefined,s.access_token);if(!m?.length){try{await api('POST','/auth/v1/logout?scope=local',{},s.access_token)}catch(_){}login('Conta sem autorização administrativa.');return;}const active={access_token:s.access_token,user_id:s.user.id,expira:exp(s)};session=active;generation++;
active.verificarTotp=async(factor,code)=>{if(session!==active||active.expira<=Date.now()||!/^[0-9a-f-]{36}$/i.test(factor)||!/^\d{6}$/.test(code))return false;const path='/auth/v1/factors/'+encodeURIComponent(factor),t=active.access_token,c=await api('POST',path+'/challenge',{},t),v=await api('POST',path+'/verify',{challenge_id:c.id,code},t);if(session!==active||!v?.access_token||exp(v)<=Date.now())return false;const u=await api('GET','/auth/v1/user',undefined,v.access_token);if(session!==active||u?.id!==active.user_id)return false;active.access_token=v.access_token;active.expira=exp(v);return await api('POST','/rest/v1/rpc/talent_vault_mfa_verificada',{},active.access_token)===true;};
actions.replaceChildren(button('Sair',logout));if(await api('POST','/rest/v1/rpc/talent_vault_mfa_verificada',{},active.access_token)===true){await load();return;}if(session!==active)return;root.replaceChildren();const host=n('section',null,'login'),area=n('div');host.append(n('h1','Confirme sua identidade'),area);root.append(host);window.TalentMfa.mount(area,active,api,false,ok=>{if(ok&&session===active)load()});}
function panel(t){const p=n('section',null,'panel');p.append(n('h2',t));return p}
function kpis(p,items){const g=n('div',null,'grid');for(const [l,v] of items){const k=n('div',null,'kpi');k.append(n('b',v),n('span',l));g.append(k)}p.append(g)}
function lines(p,items){for(const [l,v] of items){const x=n('div',null,'line');x.append(n('span',l),n('strong',v));p.append(x)}}
// ====== Back-office do Talent — fase 1 (plano em docs/BACKOFFICE.md) ======
// Regras: a tela nasce uma vez (cabeçalho, abas, véu); cada atualização compara o que mudou e mexe só nisso (morph).
// Tudo aqui é LEITURA: os dados vêm de talent_admin_snapshot (dados.backoffice, dados.retaguarda…) e de sondas do próprio navegador.
const BATIDA=1600; // ms — igual a --batida (1,6 s) em admin.css
const TABS=[['overview','Visão geral'],['busca','Busca e esteira'],['agents','Agentes e limites'],['app','Aplicação'],['banco','Banco'],['conexoes','Conexões'],['recursos','Recursos'],['clients','Clientes e acessos'],['finance','Financeiro'],['security','Segurança'],['mapa','Mapa e história']];
// Funções na nuvem: o painel não consegue perguntar o estado ao vivo; a lista foi conferida na publicação.
const FUNCOES_CONFERIDAS_EM='17/12/2026';
const FUNCOES=[
 ['talent-radar','Procura vagas nos portais e guarda no radar.','A rotina talent-radar chama a cada 30 min.','radar'],
 ['talent-radar-ingest','Recebe cargas de vagas enviadas de fora (GitHub).','Chamada por quem envia a carga.',null],
 ['talent-envio','Entrega a fila de envio ao robô e recebe o resultado.','Chamada pelo robô a cada execução.','envio'],
 ['talent-widget','Alimenta o widget do celular com os números do dia.','Chamada pelo widget.',null]];
const DOMINIOS_NOTA='O navegador não mostra a validade do certificado. O GitHub Pages renova sozinho; a medição de validade fica para a fase 2 (sonda no servidor).';
let shell=null,probes=null,probing=false,carregando=false,erroBg=null,consultadoEm=0,veuTimer=0;
const animados=new WeakSet();
// ---- formatadores
const tam=v=>{if(v==null)return 'Não medido';v=Number(v);const a=Math.abs(v);if(a<1024)return v.toLocaleString('pt-BR')+' B';if(a<1048576)return (v/1024).toLocaleString('pt-BR',{maximumFractionDigits:0})+' KB';if(a<1073741824)return (v/1048576).toLocaleString('pt-BR',{maximumFractionDigits:1})+' MB';return (v/1073741824).toLocaleString('pt-BR',{maximumFractionDigits:2})+' GB'};
const sinal=v=>v==null?'sem base ainda':(v>0?'+':v<0?'−':'')+tam(Math.abs(v));
const idadeMin=v=>v&&!isNaN(Date.parse(v))?(Date.now()-Date.parse(v))/60000:Infinity;
const ha=v=>{if(!v||isNaN(Date.parse(v)))return 'sem registro';const s=Math.round((Date.now()-Date.parse(v))/1000);if(s<45)return 'agora há pouco';if(s<3600)return 'há '+Math.max(1,Math.round(s/60))+' min';if(s<86400)return 'há '+Math.round(s/3600)+' h';return 'há '+Math.round(s/86400)+' d'};
const seg=v=>v==null?'—':Number(v)<1?'menos de 1 s':Number(v).toLocaleString('pt-BR',{maximumFractionDigits:1})+' s';
const hum=s=>{s=String(s||'');let m;if(m=s.match(/^\*\/(\d+) \* \* \* \*$/))return 'a cada '+m[1]+' min';if(m=s.match(/^\d+-59\/(\d+) \* \* \* \*$/))return 'a cada '+m[1]+' min';if(m=s.match(/^(\d+),(\d+) \* \* \* \*$/))return 'a cada '+Math.abs(m[2]-m[1])+' min';return s||'—'};
const NIVEL={ok:'Funcionando',atencao:'Atenção',falha:'Com falha',neutro:'Sem dado'};
const selo=(t,nivel)=>n('span',t,'selo '+(nivel||'neutro'));
const barra=(p,nivel)=>{const b=n('div',null,'barra '+(nivel||'ok')),i=n('i');i.style.width=Math.max(0,Math.min(100,p))+'%';b.append(i);return b};
const link=(t,href)=>{const a=n('a',t,'ext');a.href=href;a.target='_blank';a.rel='noopener noreferrer';return a};
function cabecalho(titulo,nivel,txt){const h=n('div',null,'cab');h.append(n('h3',titulo),selo(txt||NIVEL[nivel],nivel));return h}
function nota(p,t){p.append(n('p',t,'faint small'))}
function semBo(c,onde){const p=panel(onde);p.append(n('p','Esta área ainda não recebeu dados. Ela começa a aparecer assim que o banco receber a atualização 20261217130000 do back-office (a próxima leitura, a cada 5 minutos, já a traz).','faint'));c.append(p)}
// ---- atualizar no lugar: compara a árvore nova com a atual e mexe só no que mudou
function morph(a,b){
 if(a.nodeType!==b.nodeType||a.nodeName!==b.nodeName){a.replaceWith(b);return}
 if(a.nodeType===3){if(a.data!==b.data)a.data=b.data;return}
 if(a.nodeType!==1)return;
 for(const at of [...a.attributes])if(!b.hasAttribute(at.name)){if(at.name==='style')a.style.cssText='';else a.removeAttribute(at.name)}
 for(const at of b.attributes){if(at.name==='style'){if(a.style.cssText!==b.style.cssText)a.style.cssText=b.style.cssText}else if(a.getAttribute(at.name)!==at.value)a.setAttribute(at.name,at.value)} // style pelo CSSOM: a política de segurança não aceita style como atributo
 if(a.onclick!==b.onclick)a.onclick=b.onclick;
 const x=[...a.childNodes],y=[...b.childNodes],m=Math.min(x.length,y.length);
 for(let i=0;i<m;i++)morph(x[i],y[i]);
 for(let i=m;i<x.length;i++)x[i].remove();
 for(let i=m;i<y.length;i++)a.append(y[i]);
}
// ---- batida do coração: toda animação contínua usa o mesmo período e a mesma fase (relógio do documento)
const calmo=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
const QUADROS_CORACAO=[{transform:'scale(1)',offset:0},{transform:'scale(1.07)',offset:.12},{transform:'scale(1)',offset:.24},{transform:'scale(1.045)',offset:.36},{transform:'scale(1)',offset:.5},{transform:'scale(1)',offset:1}];
function sincronizar(){
 if(calmo())return;
 for(const e of document.querySelectorAll('[data-pulso]')){
  if(animados.has(e))continue;animados.add(e);
  const q=e.dataset.pulso==='brilho'?[{backgroundPosition:'200% 0'},{backgroundPosition:'-200% 0'}]:QUADROS_CORACAO;
  const a=e.animate(q,{duration:BATIDA,iterations:Infinity,easing:e.dataset.pulso==='brilho'?'linear':'ease-in-out'});a.startTime=0;
 }
}
const esq=(w,h)=>{const e=n('div',null,'esq');e.dataset.pulso='brilho';if(w)e.style.width=w;if(h)e.style.height=h;return e};
function skeleton(){const c=n('div',null,'esqueleto');c.setAttribute('aria-busy','true');c.setAttribute('aria-label','Carregando');
 for(let i=0;i<3;i++){const p=n('section',null,'panel');p.append(esq('40%','22px'));const g=n('div',null,'grid');for(let k=0;k<4;k++){const q=n('div',null,'kpi');q.append(esq('60%','28px'),esq('80%','12px'));g.append(q)}p.append(g);c.append(p)}
 return c}
const veu=n('div',null,'veu');{const b=n('b','D','marca-veu');b.dataset.pulso='coracao';veu.append(b,n('span','Carregando o painel…'))}
function veuLigar(on){clearTimeout(veuTimer);if(on){if(!veu.isConnected)document.body.append(veu);requestAnimationFrame(()=>{veu.classList.add('on');sincronizar()})}else{veuTimer=setTimeout(()=>veu.classList.remove('on'),380)}}
// ---- motivo legível do erro
const motivo=e=>e&&e.message?e.message:'Não foi possível consultar os dados.';
// ---- sondas do navegador: tudo na mesma origem do painel (a política de segurança só permite essas) e o login do Supabase
async function sonda(nome,url,o={}){const t0=performance.now();try{const r=await fetch(url,{cache:'no-store',headers:o.headers,signal:AbortSignal.timeout(8000)});const txt=o.texto?await r.text():null;return{nome,url:o.rotulo||url,ok:r.ok,status:r.status,ms:Math.round(performance.now()-t0),txt}}catch(e){return{nome,url:o.rotulo||url,ok:false,status:0,ms:Math.round(performance.now()-t0),erro:e&&e.name==='TimeoutError'?'Sem resposta em 8 s':'Sem conexão'}}}
async function sondar(){
 if(probing)return;probing=true;
 try{
  const [site,app,sw,man,st,api_]=await Promise.all([sonda('Site','../../',{rotulo:'dassh.com.br'}),sonda('App do Talent','../app/index.html',{texto:1,rotulo:'dassh.com.br/talent/app/'}),sonda('Service worker','../app/sw.js',{texto:1,rotulo:'dassh.com.br/talent/app/sw.js'}),sonda('Manifesto do app','../app/manifest.webmanifest',{rotulo:'dassh.com.br/talent/app/manifest'}),sonda('Página de status','../../status/',{rotulo:'dassh.com.br/status/'}),sonda('Banco e login (Supabase)',NUVEM+'/auth/v1/health',{headers:{apikey:NUVEM_CHAVE},rotulo:'hxrdhetvrejiyrfdcfjo.supabase.co'})]);
  let reg=null;try{if('serviceWorker' in navigator)reg=await navigator.serviceWorker.getRegistration('../app/')}catch(_){}
  const htmlApp=app.txt||'',txtSw=sw.txt||'';
  probes={em:Date.now(),lista:[site,app,sw,man,st,api_],
   appVersao:(htmlApp.match(/app\.js\?v=(\d+)/)||[])[1]||null,
   appScripts:(htmlApp.match(/<script[^>]+src="/g)||[]).length,
   swVersao:(txtSw.match(/VERSAO\s*=\s*'([^']+)'/)||[])[1]||null,
   swAppVersao:(txtSw.match(/app\.js\?v=(\d+)/)||[])[1]||null,
   swNeste:reg?(reg.active?'ativo':reg.installing||reg.waiting?'instalando':'registrado'):'não instalado neste navegador'};
 }finally{probing=false}
}
// ---- saúde geral (cada item leva à aba onde o assunto é detalhado)
function saude(d,bo){
 const it=[],idade=idadeMin(last.atualizado_em);
 it.push(['Leitura dos dados',idade<=10?'ok':idade<=30?'atencao':'falha','Última leitura '+ha(last.atualizado_em),'app']);
 if(bo){
  const jobs=bo.banco.jobs||[],falhas=jobs.reduce((a,j)=>a+Number(j.falhas_24h||0),0),parados=jobs.filter(j=>j.ativo&&idadeMin(j.ultimo_fim)>180);
  it.push(['Rotinas do banco',falhas?'falha':parados.length?'atencao':'ok',falhas?falhas+' falha(s) em 24 h':parados.length?parados.length+' sem rodar há mais de 3 h':jobs.length+' rotinas, nenhuma falha em 24 h','banco']);
  const c=bo.banco.conexoes,p=100*c.em_uso/c.limite;
  it.push(['Conexões do banco',p>=85?'falha':p>=60?'atencao':'ok',c.em_uso+' de '+c.limite+' em uso','banco']);
  const ex=bo.recursos.executor||{},ult=bo.agentes.executor.ultima_execucao;
  it.push(['Robô de inscrições',ex.pausado?'atencao':idadeMin(ult)<=720?'ok':'atencao',ex.pausado?'Pausado':'Última execução '+ha(ult),'agents']);
  it.push(['Radar de vagas',idadeMin(bo.agentes.radar.ultima_carga)<=90?'ok':'atencao','Última carga '+ha(bo.agentes.radar.ultima_carga),'agents']);
 }
 if(probes){const ruins=probes.lista.filter(x=>!x.ok);it.push(['Site, app e banco (sondas)',ruins.length?'falha':'ok',ruins.length?ruins.map(x=>x.nome).join(', ')+' sem resposta':'Todos respondendo','app'])}
 else it.push(['Site, app e banco (sondas)','neutro','Verificando…','app']);
 return it;
}
function irPara(id){tab=id;shell.tabAtual=null;render();window.scrollTo({top:0})}
// ---- cascas
function garantirShell(){
 if(shell&&shell.h1.isConnected)return;
 root.replaceChildren();
 const topo=n('div',null,'topo'),h1=n('h1','Central de operações'),snap=n('p',null,'faint small'),aviso=n('div',null,'aviso'),nav=n('nav',null,'tabs'),conteudo=n('div',null,'conteudo');
 aviso.hidden=true;conteudo.id='conteudo';
 topo.append(h1,snap);
 const botoes={};for(const [id,label] of TABS){const b=button(label,()=>irPara(id));b.setAttribute('aria-pressed',String(tab===id));nav.append(b);botoes[id]=b}
 const atualizar=button('Atualizar',()=>load(true));
 actions.replaceChildren(atualizar,button('Sair',logout));
 root.append(topo,aviso,nav,conteudo);
 shell={h1,snap,aviso,nav,conteudo,botoes,atualizar,tabAtual:null};
}
async function load(manual){
 const s=session,g=generation;if(!s||carregando)return;
 if(s.expira<=Date.now()){await logout();return}
 garantirShell();carregando=true;
 if(manual)shell.atualizar.disabled=true;
 if(!last){shell.conteudo.replaceChildren(skeleton());sincronizar();veuLigar(true)}
 try{
  const rows=await api('GET','/rest/v1/talent_admin_snapshot?select=atualizado_em,dados&limit=1',undefined,s.access_token);
  if(session!==s||g!==generation)return;
  if(!rows?.length){await logout();login('Acesso administrativo ou segundo fator não confirmado.');return}
  consultadoEm=Date.now();erroBg=null;last=rows[0];render();
  sondar().then(()=>{if(session===s&&g===generation)render()}).catch(()=>{});
 }catch(e){
  if(session!==s||g!==generation)return;
  erroBg=motivo(e);
  if(last)render();else mostrarErroInicial();
 }finally{carregando=false;if(shell)shell.atualizar.disabled=false;veuLigar(false)}
}
function mostrarErroInicial(){const p=panel('Consulta indisponível');p.append(n('p',erroBg,'msg'),n('p','Seus dados não foram alterados. Confira a conexão e tente de novo.','faint small'),button('Tentar de novo',()=>load(true),'primary'));shell.conteudo.replaceChildren(p);shell.snap.textContent=''}
function render(){
 if(!session||!last||!shell)return;
 const d=last.dados,idade=Date.now()-Date.parse(last.atualizado_em),atraso=idade>600000;
 shell.snap.textContent='Atualizado '+dt(last.atualizado_em)+' · Brasília'+(atraso?' · ATUALIZAÇÃO ATRASADA':'');
 shell.snap.classList.toggle('atraso',atraso);
 shell.aviso.hidden=!erroBg;
 if(erroBg){const a=n('div',null,'aviso-i');a.append(n('span','Não consegui atualizar agora: '+erroBg+'. Mostrando os dados de '+ha(last.atualizado_em)+'.'),button('Tentar de novo',()=>load(true)));shell.aviso.replaceChildren(a)}else shell.aviso.replaceChildren();
 for(const [id,b] of Object.entries(shell.botoes))b.setAttribute('aria-pressed',String(tab===id));
 const mudou=shell.tabAtual!==tab;
 if(tab==='mapa'&&!mudou)return; // o mapa é estático: não precisa redesenhar a cada leitura
 const novo=n('div',null,'conteudo');novo.id='conteudo';
 const bo=d.backoffice;
 const V={overview:vVisao,busca:vBusca,agents:vAgentes,app:vApp,banco:vBanco,conexoes:vConexoes,recursos:vRecursos,clients:vClientes,finance:vFinanceiro,security:vSeguranca,mapa:vMapa};
 V[tab](novo,d,bo);
 if(mudou){shell.conteudo.replaceChildren(...novo.childNodes);shell.conteudo.classList.remove('entra');void shell.conteudo.offsetWidth;shell.conteudo.classList.add('entra');shell.tabAtual=tab}
 else morph(shell.conteudo,novo);
 sincronizar();
}
// ---- Visão geral: números por dono (C7), esteira, saúde e resumo da busca
function vVisao(c,d,bo){
 const t=d.retaguarda||{},k=t.numeros||{};
 if(bo){
  const o=bo.dono,soma=o.robo+o.voce+o.conferir+o.decidir,p=panel('Vagas em aberto: de quem é a vez');
  const g=n('div',null,'dono');
  for(const [rot,v,sub,cls,aba] of [['O robô termina',o.robo,'Formulário começado; o robô conclui sozinho.','robo','agents'],['Depende de você',o.voce,'Falta resposta, aprovação ou login seu.','voce','busca'],['Conferir no portal',o.conferir,'Pode ter sido enviada: confirme no portal.','conferir','busca'],['Decidir',o.decidir,'Achada e parada: segue para o robô ou é descartada.','decidir','busca']]){
   const x=n('div',null,'dono-i '+cls);x.append(n('b',num(v)),n('strong',rot),n('span',sub));g.append(x)}
  p.append(g);
  nota(p,soma===Number(o.em_aberto)?'A soma confere: '+num(o.robo)+' + '+num(o.voce)+' + '+num(o.conferir)+' + '+num(o.decidir)+' = '+num(o.em_aberto)+' em aberto (de '+num(o.vagas)+' vagas no diário, '+num(o.enviadas)+' enviadas).':'Atenção: a soma por dono ('+soma+') não bate com o total em aberto ('+o.em_aberto+'). Avise a equipe técnica.');
  c.append(p);
  const e=panel('Esteira (ainda fora dos números acima)');
  kpis(e,[['Fila do robô',num(o.esteira_fila)],['Match sem decisão',num(o.esteira_match)],['Perguntas abertas para você',num(o.perguntas_abertas)]]);
  nota(e,'A vaga só entra nos números quando o robô age ou você decide. Fila do robô: liberadas esperando envio. Match: vagas que pedem sua decisão. Perguntas: o portal pediu algo que só você responde.');
  c.append(e);
 }else semBo(c,'Vagas em aberto: de quem é a vez');
 const s=panel('Saúde geral');const gs=n('div',null,'saude');
 for(const [nome,nivel,txt,aba] of saude(d,bo)){const b=button(null,()=>irPara(aba),'saude-i '+nivel);b.append(n('strong',nome),selo(NIVEL[nivel],nivel),n('span',txt));gs.append(b)}
 s.append(gs);c.append(s);
 const r=panel('Busca agora');kpis(r,[['Vagas',num(k.vagas)],['Inscrições',num(k.inscricoes)],['Hoje',num(k.hoje)],['Em aberto',num(k.em_aberto)],['Descartadas',num(k.descartadas)]]);c.append(r);
}
// ---- Busca e esteira (já existia; só ganhou o contêiner)
const dia=v=>{const [a,m,x]=String(v).split('-');return x+'/'+m};
function vBusca(c,d){
 const t=d.retaguarda||{},x=t.executor||{};
 const p2=panel('Candidaturas por dia');const dias=t.por_dia||[],mx=Math.max(1,...dias.map(z=>z.n)),b=n('div',null,'barras');
 dias.forEach((z,i)=>{const e=n('div',null,i===dias.length-1?'hoje':'');e.style.height=Math.max(2,Math.round(100*z.n/mx))+'%';e.title=dia(z.dia)+': '+z.n;e.append(n('span',z.n));b.append(e)});
 const eixo=n('div',null,'eixo');dias.forEach(z=>eixo.append(n('span',dia(z.dia))));p2.append(b,eixo);c.append(p2);
 const g=n('div',null,'duas');
 const p3=panel('Inscrições por portal');lines(p3,Object.entries(t.por_portal||{}));g.append(p3);
 const p4=panel('Esteira e executor');lines(p4,[['Executor',x.pausado?'Pausado':'Ligado'],['Janela',x.janela||'—'],['Lote / execuções por dia',(x.lote??'—')+' / '+(x.por_dia??'—')],['Execuções hoje',num(x.execucoes_hoje)],['Minutos no mês',num(x.minutos_mes)+' de '+num(x.teto_min_mes)],['Última execução',dt(x.ultima)],...Object.entries(t.fila||{}).map(([a,v])=>['Fila · '+a,num(v)])]);g.append(p4);c.append(g);
 const p5=panel('Rotinas na nuvem');lines(p5,(t.jobs||[]).map(j=>[j.job+' ('+hum(j.quando)+')',(j.ativo?'':'desligado · ')+(j.status==='succeeded'?'ok':j.status||'sem execução')+' · '+dt(j.ultimo)]));c.append(p5);
 const p6=panel('Atividade dos agentes');const ul=n('ul',null,'diario');for(const e of t.agentes||[]){const li=n('li');li.append(n('b',dt(e.em)+' · '+String(e.tipo||'').replace(/_/g,' ')));if(e.texto)li.append(n('div',e.texto,'faint'));ul.append(li)}if(!ul.children.length)ul.append(n('li','Sem atividade.','faint'));p6.append(ul);c.append(p6);
}
// ---- Agentes e limites
function nivelJobs(js){if(!js.length)return['neutro','Sem rotina'];if(js.some(j=>Number(j.falhas_24h)>0))return['falha',js.reduce((a,j)=>a+Number(j.falhas_24h),0)+' falha(s) em 24 h'];if(js.some(j=>!j.ativo))return['atencao','Rotina desligada'];if(js.some(j=>idadeMin(j.ultimo_fim)>180))return['atencao','Sem rodar há horas'];return['ok','Funcionando']}
function cartao(c,nome,desc,nivel,txt,linhas,extra){const p=n('section',null,'panel cartao');p.append(cabecalho(nome,nivel,txt),n('p',desc,'faint small'));lines(p,linhas);if(extra)p.append(extra);c.append(p)}
function vAgentes(c,d,bo){
 const m=d.motor||{},r=d.radar||{},o=d.operacao||{},e=m.estados||{};
 if(!bo)semBo(c,'Agentes e limites');
 else{
  const J=nome=>(bo.banco.jobs||[]).filter(j=>nome.includes(j.job)),ag=bo.agentes,ex=bo.recursos.executor||{},rb=bo.conexoes.robo||{},fp=ag.executor.fila_por_estado||{};
  const g=n('div',null,'cartoes');
  const jr=J(['talent-radar']);{const [nv,tx]=nivelJobs(jr);cartao(g,'Radar','Procura vagas novas nos portais de TI.',nv,tx,[['Rotina',jr[0]?hum(jr[0].quando):'—'],['Última execução',ha(jr[0]?.ultimo_fim)],['Duração média',seg(jr[0]?.duracao_media_s)],['Falhas em 24 h',num(jr[0]?.falhas_24h)],['Última carga de vagas',ha(ag.radar.ultima_carga)],['Vagas coletadas na última carga',num(bo.conexoes.radar?.coletados_ultima)],['Anúncios guardados',num(ag.radar.anuncios)]])}
  const ja=J(['talent-analista','talent-engine-repor-triagem']);{const [nv,tx]=nivelJobs(ja);cartao(g,'Analista','Lê cada vaga, compara com o seu perfil e decide: robô, Match ou descarte.',nv,tx,[['Rotinas',ja.map(j=>j.job.replace('talent-','')+' ('+hum(j.quando)+')').join(' · ')||'—'],['Última execução',ha(ja.map(j=>j.ultimo_fim).sort().pop())],['Na fila para analisar',num(ag.analista.fila)],['Match esperando você',num(ag.analista.match)],['Liberadas para o robô',num(ag.analista.liberadas)],['Concluídas / esgotadas',num(ag.analista.concluidas)+' / '+num(ag.analista.esgotadas)],['Reservas expiradas',num(ag.analista.reservas_expiradas)],['Última análise concluída',ha(ag.analista.ultima_analise)]])}
  {const nv=ex.pausado?'atencao':(rb.execucoes_24h>0||idadeMin(ag.executor.ultima_execucao)<=720?'ok':'atencao');
   const ult=(rb.ultimas||[])[0],extra=ult&&ult.run_id?n('p',null,'faint small'):null;if(extra){extra.append('Última execução no GitHub: ',link('abrir no GitHub','https://github.com/ClaudioSirimarco/DASSH-talent/actions/runs/'+encodeURIComponent(ult.run_id)))}
   cartao(g,'Robô de inscrições (executor)','Envia as candidaturas liberadas, em horários fixos, pelo GitHub Actions.',nv,ex.pausado?'Pausado':NIVEL[nv],[['Horários','9h25, 12h25, 15h25 e 18h25 (Brasília)'],['Última execução',ha(ag.executor.ultima_execucao)],['Execuções nas últimas 24 h',num(rb.execucoes_24h)],['Fila: liberadas para ele',num(fp.liberada??0)],['Fila: esperando resposta sua',num(fp.pergunta_pendente??0)],['Mais antiga na fila',ha(ag.executor.mais_antiga_liberada)],['Aviso do robô',ag.executor.aviso||'Nenhum']],extra)}
  const jt=J(['talent-retomada']);{const [nv,tx]=nivelJobs(jt);cartao(g,'Retomada','Pega formulários da Gupy que ficaram pela metade e devolve à fila do robô.',nv,tx,[['Rotina',jt[0]?hum(jt[0].quando):'—'],['Última execução',ha(jt[0]?.ultimo_fim)],['Falhas em 24 h',num(jt[0]?.falhas_24h)],['Na fila do robô agora',num(ag.retomada.na_fila)]])}
  c.append(g);
  const l=panel('Limites e filas');
  const cn=bo.banco.conexoes;
  lines(l,[['Máximo por execução do robô',num(ex.lote_por_execucao)+' vagas'],['Execuções por dia',num(ex.execucoes_por_dia)],['Intervalo mínimo entre execuções',num(ex.intervalo_min_horas)+' h'],['Janela permitida',ex.hora_inicio+'h às '+ex.hora_fim+'h'],['Teto de minutos no mês',num(rb.minutos_mes)+' de '+num(ex.teto_minutos_mes)+' min'],['Conexões ao banco (limite)',num(cn.em_uso)+' de '+num(cn.limite)],['Fila do robô',num(fp.liberada??0)+' esperando · '+num(fp.pergunta_pendente??0)+' com pergunta']]);
  nota(l,'Limites só para leitura. Mudar um limite entra na fase 2, com confirmação e registro de quem mudou.');c.append(l);
 }
 const p=panel('Operação e produtividade');kpis(p,[['Anúncios',num(r.anuncios)],['Aguardando',num(e.pendente??0)],['Em análise',num(e.em_analise??0)],['Concluídas',num(e.concluida??0)],['Esgotadas',num(e.esgotada??0)],['Envios registrados hoje',num(o.envios_registrados_hoje)]]);lines(p,[['Última análise',dt(m.ultima_analise)],['Última atribuição',dt(o.ultima_atribuicao)],['Último resultado do operador',dt(o.ultimo_resultado)],['Última conferência',dt(o.ultima_conferencia)],['Último cron do motor',dt(m.ultimo_cron)],['Reservas expiradas',num(m.reservas_expiradas)]]);nota(p,'Registros do banco, não status ao vivo dos agentes nem comprovante independente de envio.');c.append(p);
}
// ---- Aplicação: versão publicada, service worker, saúde e domínios
function vApp(c,d,bo){
 const p=panel('Versão publicada do app');
 if(!probes){const g=n('div',null,'grid');for(let i=0;i<4;i++){const q=n('div',null,'kpi');q.append(esq('60%','28px'),esq('80%','12px'));g.append(q)}p.append(g)}
 else{
  kpis(p,[['Versão do app (app.js)',probes.appVersao?'v'+probes.appVersao:'Não lida'],['Service worker',probes.swVersao||'Não lido'],['Arquivos do app',probes.appScripts?num(probes.appScripts)+' scripts':'Não lido'],['Conexão segura (https)',location.protocol==='https:'?'Sim':'Não']]);
  const igual=probes.appVersao&&probes.swAppVersao?probes.appVersao===probes.swAppVersao:null;
  lines(p,[['Service worker e app na mesma versão?',igual==null?'Não deu para comparar':igual?'Sim (v'+probes.appVersao+')':'Não: app v'+probes.appVersao+' e service worker v'+probes.swAppVersao],['Service worker neste navegador',probes.swNeste],['Conferido',ha(new Date(probes.em).toISOString())]]);
  nota(p,'Lido do próprio site publicado (index.html e sw.js do app). Se as versões divergem, quem já abriu o app pode ver a tela antiga até recarregar.');
 }
 c.append(p);
 const h=panel('Saúde da aplicação');
 const idade=idadeMin(last.atualizado_em);
 lines(h,[['Última leitura dos dados',dt(last.atualizado_em)+' ('+ha(last.atualizado_em)+')'],['Última consulta deste painel',consultadoEm?ha(new Date(consultadoEm).toISOString()):'—'],['Atualização dos dados',idade<=10?'Em dia (a cada 5 min)':'Atrasada: '+Math.round(idade)+' min sem atualizar']]);
 if(bo){const jr=(bo.banco.jobs||[]).find(j=>j.job==='talent-admin-snapshot');if(jr)lines(h,[['Rotina que gera esta leitura',(jr.ultimo_status==='succeeded'?'ok':jr.ultimo_status||'sem execução')+' · '+num(jr.execucoes_24h)+' execuções e '+num(jr.falhas_24h)+' falha(s) em 24 h']])}
 c.append(h);
 const dm=panel('Domínios e endereços');
 if(!probes)dm.append(esq('100%','16px'),esq('90%','16px'),esq('95%','16px'));
 else for(const x of probes.lista){const l=n('div',null,'line');const e=n('span',null,'esq-t');e.append(n('strong',x.nome),n('small',x.url,'faint'));const dir=n('span',null,'dir');dir.append(selo(x.ok?'No ar':'Sem resposta',x.ok?'ok':'falha'),n('small',(x.status?'HTTP '+x.status+' · ':'')+(x.erro||x.ms+' ms'),'faint'));l.append(e,dir);dm.append(l)}
 nota(dm,'Domínio principal: dassh.com.br (GitHub Pages). Subdomínios cadastrados: nenhum; o site, o app e este painel usam caminhos dentro de dassh.com.br. '+DOMINIOS_NOTA);
 c.append(dm);
}
// ---- Banco
function vBanco(c,d,bo){
 if(!bo){semBo(c,'Banco');return}
 const b=bo.banco,cr=b.crescimento||{},cn=b.conexoes,p=panel('Tamanho do banco');
 kpis(p,[['Banco inteiro',tam(b.bytes)],['Tabelas do Talent',tam(b.bytes_talent)],['Cópias de segurança antigas',tam(b.bytes_copias)],['Crescimento em 24 h',sinal(cr.banco_24h)],['Crescimento em 7 dias',sinal(cr.banco_7d)]]);
 nota(p,'Versão do banco: PostgreSQL '+b.versao+'. O limite de espaço do plano contratado não é visível por dentro do banco; entra na fase 2, com a API de gestão. '+(cr.dia_base_24h?'Crescimento medido contra o dia '+dia(cr.dia_base_24h)+'.':'O histórico começa hoje: o crescimento aparece a partir de amanhã.'));c.append(p);
 const t=panel('As '+(b.tabelas||[]).length+' maiores tabelas do Talent'),mx=Math.max(1,...(b.tabelas||[]).map(x=>x.bytes));
 for(const x of b.tabelas||[]){const l=n('div',null,'tab-i');const cab=n('div',null,'tab-c');cab.append(n('strong',x.nome),n('span',tam(x.bytes)));l.append(cab,barra(100*x.bytes/mx,x.tipo==='copia'?'atencao':'ok'));
  l.append(n('small',num(x.linhas)+' linhas · '+(x.cresc_24h==null?'crescimento: sem base ainda':sinal(x.cresc_24h)+' em 24 h')+' · '+num(x.inseridas)+' inseridas, '+num(x.atualizadas)+' atualizadas, '+num(x.apagadas)+' apagadas'+(x.tipo==='copia'?' · cópia antiga':''),'faint'));t.append(l)}
 nota(t,'Barras em amarelo são cópias feitas durante a migração; podem ser apagadas depois de conferidas (decisão da fase 2).');c.append(t);
 const k=panel('Conexões em uso'),pc=100*cn.em_uso/cn.limite;
 kpis(k,[['Em uso agora',num(cn.em_uso)+' de '+num(cn.limite)],['Trabalhando',num(cn.ativas)],['Ociosas',num(cn.ociosas)],['Presas em transação',num(cn.em_transacao_parada)]]);k.append(barra(pc,pc>=85?'falha':pc>=60?'atencao':'ok'));
 lines(k,Object.entries(cn.por_papel||{}).map(([a,v])=>['Conexões de '+a,num(v)]));
 nota(k,'O limite é do banco ('+cn.limite+', com '+cn.reservadas+' reservadas). O pooler do Supabase fica na frente e não aparece aqui.');c.append(k);
 const j=panel('Rotinas do banco (últimas 24 h)');
 for(const r of b.jobs||[]){const nv=Number(r.falhas_24h)>0?'falha':!r.ativo?'atencao':idadeMin(r.ultimo_fim)>180?'atencao':'ok';const l=n('div',null,'tab-i');const cab=n('div',null,'tab-c');cab.append(n('strong',r.job),selo(!r.ativo?'Desligada':Number(r.falhas_24h)>0?r.falhas_24h+' falha(s)':'Sem falhas',nv));l.append(cab,n('small',hum(r.quando)+' · última '+ha(r.ultimo_fim)+' · '+num(r.execucoes_24h)+' execuções · duração média '+seg(r.duracao_media_s)+' (maior '+seg(r.duracao_max_s)+')'+(r.ultimo_erro?' · erro: '+r.ultimo_erro:''),'faint'));j.append(l)}
 c.append(j);
 const q=panel('Consultas mais lentas do Talent');
 if(!(b.consultas_lentas||[]).length)q.append(n('p','Sem consultas medidas ainda.','faint'));
 for(const x of b.consultas_lentas||[]){const l=n('div',null,'tab-i');l.append(n('strong',num(x.media_ms)+' ms em média · '+num(x.chamadas)+' chamadas'),n('small',x.consulta,'faint mono'));q.append(l)}
 nota(q,'Somente consultas que citam tabelas do Talent, com pelo menos 20 chamadas. O texto é o modelo da consulta, sem valores.');c.append(q);
 const a=panel('Armazenamento de arquivos');
 for(const x of b.armazenamento||[])lines(a,[[x.bucket+(x.publico?' (PÚBLICO)':' (privado)'),num(x.objetos)+' arquivo(s) · '+tam(x.bytes)]]);c.append(a);
}
// ---- Conexões: funções na nuvem, robô no GitHub, portais e chamadas
function vConexoes(c,d,bo){
 const r=d.radar||{},cx=bo&&bo.conexoes;
 const f=panel('Funções na nuvem');
 for(const [nome,para,quem,ev] of FUNCOES){
  const l=n('div',null,'tab-i'),cab=n('div',null,'tab-c');cab.append(n('strong',nome),selo('Publicada','ok'));
  let uso='Sem registro de uso no banco.';
  if(cx&&ev==='radar')uso='Última carga '+ha(cx.radar.ultima_carga)+' · '+num(cx.radar.cargas_24h)+' cargas em 24 h.';
  if(cx&&ev==='envio')uso='Último envio confirmado '+ha(cx.envio.ultimo_envio)+' · último resultado do robô '+ha(cx.envio.ultimo_resultado)+'.';
  l.append(cab,n('small',para+' '+quem,'faint'),n('small',uso,'faint'));f.append(l)}
 nota(f,'Lista conferida na publicação em '+FUNCOES_CONFERIDAS_EM+'. O painel não consegue perguntar o estado ao vivo de uma função; isso entra na fase 2, com um agente de plataformas.');c.append(f);
 if(cx){
  const h=panel('Chamadas das rotinas às funções (24 h)');
  kpis(h,[['Chamadas',num(cx.chamadas_http.total_24h)],['Com erro',num(cx.chamadas_http.erros_24h)],['Última chamada',ha(cx.chamadas_http.ultima)]]);nota(h,'Chamadas feitas pelo próprio banco. Chamadas feitas de fora (robô, widget) não aparecem aqui.');c.append(h);
  const g=panel('Robô de inscrições no GitHub');
  kpis(g,[['Execuções em 24 h',num(cx.robo.execucoes_24h)],['Minutos no mês',num(cx.robo.minutos_mes)+' min']]);
  if(!(cx.robo.ultimas||[]).length)g.append(n('p','Nenhuma execução registrada.','faint'));
  for(const x of cx.robo.ultimas||[]){const l=n('div',null,'tab-i'),cab=n('div',null,'tab-c');cab.append(n('strong',dt(x.quando)),x.run_id?link('Abrir no GitHub','https://github.com/ClaudioSirimarco/DASSH-talent/actions/runs/'+encodeURIComponent(x.run_id)):n('span','sem link'));l.append(cab,n('small',num(x.liberados)+' liberadas (limite '+num(x.limite)+') · '+num(x.minutos)+' min'+(x.observacao?' · '+x.observacao:''),'faint'));g.append(l)}
  nota(g,'O repositório do robô é privado: os dados vêm do registro de execuções no banco, não da API do GitHub. Os links abrem só para quem tem acesso.');c.append(g);
 }else semBo(c,'Robô e chamadas');
 const p=panel('Radar e serviços');lines(p,[['Última carga',dt(r.ultima_carga)],...Object.entries(r.portais||{}).map(([k,v])=>[k,num(v)])]);nota(p,'Estoque observado, não disponibilidade em tempo real. Navegadores, cofre externo e push remoto ainda não integrados.');c.append(p);
 const i=panel('Integrações');
 lines(i,[['Banco e login','Supabase (São Paulo)'],['Site e app','GitHub Pages em dassh.com.br'],['Robô de inscrições','GitHub Actions (repositório privado)'],['Radar','Rotina do banco + função talent-radar']]);
 nota(i,'Integrações externas ainda sem leitura de estado (Google, e-mail, cobrança) entram na fase 2.');c.append(i);
}
// ---- Recursos: chaves liga/desliga, só leitura
function chave(c,nome,ligado,txt,explica,linhas){const p=n('section',null,'panel cartao');p.append(cabecalho(nome,ligado===null?'neutro':ligado?'ok':'atencao',txt),n('p',explica,'faint small'));if(linhas)lines(p,linhas);c.append(p)}
function vRecursos(c,d,bo){
 const p=panel('Recursos e chaves');p.append(n('p','Aqui você vê o que está ligado ou desligado e o que cada chave faz. Nesta fase é só leitura: mudar uma chave entra na fase 2, com confirmação e registro de quem mudou.','faint'));c.append(p);
 if(!bo){semBo(c,'Chaves');return}
 const r=bo.recursos,ex=r.executor||{},ca=r.candidaturas_automaticas||{},po=r.portais||{},g=n('div',null,'cartoes');
 chave(g,'Robô de inscrições',!ex.pausado,ex.pausado?'Pausado':'Ligado','Quando está pausado, o robô não envia nenhuma candidatura, mesmo com vagas na fila. Chave: talent_executor_config.pausado.',[['Máximo por execução',num(ex.lote_por_execucao)+' vagas'],['Execuções por dia',num(ex.execucoes_por_dia)],['Intervalo mínimo',num(ex.intervalo_min_horas)+' h'],['Janela',ex.hora_inicio+'h às '+ex.hora_fim+'h'],['Teto no mês',num(ex.teto_minutos_mes)+' min'],['Alterado em',dt(ex.atualizado_em)]]);
 chave(g,'Candidaturas automáticas',ca.ligado>0&&ca.desligado===0?true:ca.ligado===0?false:null,ca.ligado+' ligado(s) · '+ca.desligado+' desligado(s)','Ligado: o robô envia sozinho as vagas aprovadas pelo analista. Desligado: tudo passa pelo Match e você decide vaga a vaga. Chave do perfil: candidaturas_automaticas (última revisão de cada perfil).');
 chave(g,'Portais ativos',po.ativos>0,num(po.ativos)+' de '+num(po.total),'Portais que o radar pode usar. Busca ligada em '+num(po.busca)+' e inscrição automática em '+num(po.inscricao)+'.');
 chave(g,'Piloto (mais de uma pessoa)',r.piloto_ativos>0,r.piloto_ativos>0?num(r.piloto_ativos)+' ativo(s)':'Nenhum ativo','Libera o Talent para outras pessoas além do titular. Chave: talent_piloto_acesso.ativo.');
 const jobs=bo.banco.jobs||[];chave(g,'Rotinas do banco',jobs.every(j=>j.ativo),jobs.filter(j=>j.ativo).length+' de '+jobs.length+' ligadas','Rotinas agendadas no banco (radar, analista, retomada, leitura deste painel). Ficam em cron.job; nenhuma é alterada daqui.');
 c.append(g);
}
// ---- Clientes e acessos (clientes/assinaturas já existiam; ganhou acessos)
function vClientes(c,d,bo){
 const cl=d.clientes||{};
 const p=panel('Clientes e assinaturas');kpis(p,[['Acesso legado',num(cl.legado)],['Pilotos ativos',num(cl.pilotos)],['Assinaturas',num(Object.values(cl.assinaturas||{}).reduce((a,b)=>a+Number(b),0))]]);lines(p,Object.entries(cl.assinaturas||{}).map(([k,v])=>[k,num(v)]));nota(p,'Checkout e gestão comercial ainda não integrados.');c.append(p);
 if(!bo){semBo(c,'Acessos');return}
 const a=bo.acessos,u=panel('Acessos');
 kpis(u,[['Contas',num(a.usuarios)],['Entraram em 7 dias',num(a.ativos_7d)],['Entraram em 30 dias',num(a.ativos_30d)],['Com segundo fator',num(a.com_segundo_fator)]]);
 if((a.assinaturas||[]).length)lines(u,a.assinaturas.map(x=>['Plano '+x.plano+' · '+x.status,num(x.n)]));else nota(u,'Nenhuma assinatura registrada ainda.');
 c.append(u);
 const ad=panel('Quem é administrador');
 for(const x of a.admins||[]){const l=n('div',null,'tab-i'),cab=n('div',null,'tab-c');cab.append(n('strong',x.email+' · '+x.papel),selo(x.ativo?'Ativo':'Desativado',x.ativo?'ok':'neutro'));l.append(cab,n('small','Segundo fator: '+(x.segundo_fator?'sim':'NÃO') +' · último acesso '+ha(x.ultimo_acesso)+' · administrador desde '+dt(x.desde),'faint'));ad.append(l)}
 nota(ad,'E-mails aparecem mascarados. O acesso a este painel exige segundo fator.');c.append(ad);
 const ls=panel('Últimos acessos');
 for(const x of a.lista||[]){const l=n('div',null,'tab-i'),cab=n('div',null,'tab-c');const papeis=[x.admin&&'administrador',x.piloto&&'piloto',x.legado&&'titular legado'].filter(Boolean).join(', ')||'conta comum';cab.append(n('strong',x.email),selo(x.segundo_fator?'2º fator':'sem 2º fator',x.segundo_fator?'ok':'neutro'));l.append(cab,n('small',papeis+' · entrou '+ha(x.ultimo_acesso)+' · criada em '+dt(x.criado),'faint'));ls.append(l)}
 nota(ls,'As 20 contas com acesso mais recente.');c.append(ls);
}
function vFinanceiro(c,d){const f=d.financeiro||{};const p=panel('FinOps — orçamento e custos internos');kpis(p,[['Orçamentos ativos',num(f.orcamentos_ativos)],['Limite',usd(f.limite_usd)],['Reservado',usd(f.reservado_usd)],['Conciliado',usd(f.conciliado_usd)],['Faturado',usd(f.faturado_usd)]]);lines(p,(f.medicoes||[]).map(x=>[x.componente+' · '+x.metrica,num(x.quantidade)+' ('+x.eventos+' eventos)']));nota(p,'Medições dos últimos 30 dias; orçamento do mês UTC. Tempo de reserva não é custo de IA. Receita e margem ainda não integradas.');c.append(p)}
function vSeguranca(c,d,bo){
 const v=d.vault||{};const p=panel('Segurança e conexões');
 const it=[['Portais cadastrados',num(v.portais)],['Solicitações em aberto',num(v.solicitacoes)]];
 if(bo){const sem=(bo.acessos.admins||[]).filter(x=>x.ativo&&!x.segundo_fator).length,pub=(bo.banco.armazenamento||[]).filter(x=>x.publico).length;it.push(['Administradores sem segundo fator',num(sem)],['Pastas de arquivos públicas',num(pub)])}
 kpis(p,it);p.append(n('p','Somente leitura, autorização administrativa e segundo fator. Sem exposição de credenciais, cookies ou dados pessoais; e-mails sempre mascarados.','faint'));c.append(p);
}
function vMapa(c){c.append(window.TalentMapa?window.TalentMapa.montar():n('p','O mapa não carregou. Atualize a página.','faint'))}
setInterval(()=>{if(session&&session.expira<=Date.now())logout();else if(session&&last&&!document.hidden)load()},60000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&session&&last&&Date.now()-consultadoEm>60000)load()});
(async()=>{const q=new URLSearchParams(location.search),code=q.get('code'),v=sessionStorage.getItem('talent-admin-pkce');sessionStorage.removeItem('talent-admin-pkce');if(location.search||location.hash)history.replaceState(null,'',location.pathname);login();if(code&&v)try{await adopt(await api('POST','/auth/v1/token?grant_type=pkce',{auth_code:code,code_verifier:v}))}catch(_){login('Login externo não concluído.')}else if(code||q.has('error'))login('Login externo não concluído.')})();
