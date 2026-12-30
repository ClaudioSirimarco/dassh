// DASSH Back-office — console de administração da plataforma DASSH (https://dassh.com.br/gestao/backoffice/). Seção Talent.
// Mora em /gestao/backoffice/, com todos os arquivos dele na mesma pasta. Entrada, em porta.js: mesma conta e mesma sessão do app do Talent.
//  1. sessão passada pelo app nesta aba (TalentUnlock.receber, cifrada, some na leitura) → entra direto;
//  2. acesso salvo no aparelho em "manter conectado" (sem biometria) → abre em silêncio, igual ao app;
//  3. senão → tela de entrada daqui: Google, GitHub, Face ID ou e-mail e senha. Google e GitHub voltam por /talent/app/, que
//     já está na lista do Supabase, e o app devolve a sessão para cá.
// Depois: só entra o proprietário ou quem ele convidou (dassh_admin_quem), cada um com o seu nível e os seus projetos. O proprietário
// escolhe se quer o código do autenticador; convidado sempre usa. Quem decide é o banco, não a tela. Cofre e assinaturas pedem o código sempre. Se a sessão do app
// já está em aal2, não pede de novo; se pede, usa o mesmo componente do app (TalentMfa). Só a chave publicável.
const NUVEM = 'https://hxrdhetvrejiyrfdcfjo.supabase.co', NUVEM_CHAVE = 'sb_publishable_v8iFSJ-BblooLQidj2XXyw_iQ63m5GR';
const APP_URL=new URL('/talent/app/',location.origin).href;
const root=document.getElementById('raiz');
let session=null,last=null,tab='painel',proj='todos',generation=0;
const n=(t,v,c)=>{const e=document.createElement(t);if(v!=null)e.textContent=String(v);if(c)e.className=c;return e};
const button=(v,cb,c)=>{const e=n('button',v,c);e.type='button';e.onclick=cb;return e};
const dt=v=>v&&!isNaN(Date.parse(v))?new Date(v).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo'}):'Não registrado';
const num=v=>v==null?'Não medido':Number(v).toLocaleString('pt-BR',{maximumFractionDigits:4});
const usd=v=>v==null?'Não aferido':Number(v).toLocaleString('pt-BR',{style:'currency',currency:'USD',maximumFractionDigits:6});
async function api(method,path,body,token){
 let r;
 try{r=await fetch(NUVEM+path,{method,cache:'no-store',signal:AbortSignal.timeout(15000),headers:{apikey:NUVEM_CHAVE,Authorization:'Bearer '+(token||NUVEM_CHAVE),'Content-Type':'application/json'},body:body===undefined?undefined:JSON.stringify(body)})}
 catch(_){const e=Error('Sem conexão com a internet ou com o servidor');e.rede=true;throw e}
 if(!r.ok){const e=Error(r.status===401?'Sessão vencida':r.status===403?'Acesso recusado':'O servidor respondeu com erro '+r.status);e.status=r.status;throw e}
 const t=await r.text();return t?JSON.parse(t):null;
}
const exp=s=>Number(s.expires_at)>0?Number(s.expires_at)*1000:Date.now()+Number(s.expires_in||0)*1000;
// ====== entrada (mesma conta e mesma sessão do app) ======
const U=()=>window.TalentUnlock;
const rotaAtual=()=>{const h=location.hash.slice(1);return /^\/[a-z0-9/-]{0,60}$/.test(h)?h:''};
// Proteção contra vaivém: se o app devolveu a sessão e ela não serviu duas vezes seguidas, para e explica.
const VAIVEM='dassh-bo:idas';
function irParaApp(){
 let idas=[];try{idas=JSON.parse(sessionStorage.getItem(VAIVEM)||'[]').filter(t=>Date.now()-t<60000)}catch(_){}
 if(idas.length>=2){try{sessionStorage.removeItem(VAIVEM)}catch(_){}return porta('Não foi possível abrir a sessão','A conta entrou no app, mas a sessão não chegou ao Back-office. Tente de novo; se repetir, saia do app e entre outra vez.',[['Tentar de novo',()=>location.reload(),'primary'],['Abrir o app do Talent',APP_URL]])}
 idas.push(Date.now());try{sessionStorage.setItem(VAIVEM,JSON.stringify(idas))}catch(_){}
 veuLigar(true,'Abrindo a entrada…');
 const u=new URL(APP_URL);u.searchParams.set('volta','backoffice');const r=rotaAtual();if(r)u.searchParams.set('rota',r);
 location.replace(u.href);
}
function sessaoDe(x,email){return{access_token:x.access_token,refresh_token:x.refresh_token,expira:exp(x),user_id:x.user.id,email:x.user.email||email||''}}
async function iniciar(){
 if(window.DASSH_INDO)return;
 veuLigar(true,'Abrindo o Back-office…');
 if(conviteGuardar())return conviteAbrir();
 let s=null;
 try{
  const p=await U().receber();
  if(p&&p.accessToken&&p.expira>Date.now()+60000)s={access_token:p.accessToken,refresh_token:p.refreshToken,expira:p.expira,user_id:p.userId,email:p.email};
 }catch(_){}
 if(!s){
  const st=await U().estado().catch(()=>null);
  if(st?.modo==='aparelho'){
   try{
    const r=await U().desbloquear();
    const novo=await api('POST','/auth/v1/token?grant_type=refresh_token',{refresh_token:r.refreshToken});
    if(novo?.user?.id!==r.userId||!novo.access_token||!novo.refresh_token)throw Error('Conta diferente');
    await U().regravar(r.userId,novo.refresh_token).catch(()=>{});
    s=sessaoDe(novo,r.email);
   }catch(e){if(e.rede)return porta('Sem conexão',motivo(e)+'. Nada foi alterado.',[['Tentar de novo',iniciar,'primary']])}
  }
 }
 if(!s)return irParaEntrada();
 return adotar(s);
}
async function adotar(s){
 session=s;generation++;
 veuLigar(true,'Conferindo o acesso…');
 let q;
 try{if(conviteLer()&&!await conviteAceitar(s))return;q=await api('POST','/rest/v1/rpc/dassh_admin_quem',{},s.access_token)}
 catch(e){
  if(session!==s)return;
  if(e.status===401){session=null;return irParaEntrada()}
  return porta('Não foi possível conferir o acesso',motivo(e)+'.',[['Tentar de novo',()=>adotar(s),'primary']]);
 }
 if(session!==s)return;
 try{sessionStorage.removeItem(VAIVEM)}catch(_){}
 if(!q){session=null;return porta('Esta conta não tem acesso ao Back-office','Você entrou como '+(s.email||'esta conta')+'. O Back-office é só para a equipe autorizada pelo proprietário. Nada foi aberto.',[['Voltar ao Talent',APP_URL,'primary'],['Sair e entrar com outra conta',()=>sair(s)]])}
 s.papel=q.papel;s.projetos=q.projetos;
 s.verificarTotp=(f,c)=>verificarTotp(s,f,c);
 if(q.entra===true)return entrarNoConsole();
 portaMfa(s);
}
// Segundo fator: o mesmo desafio do app; os tokens novos (aal2) voltam cifrados para o aparelho, e o app também ganha.
async function verificarTotp(s,factor,code){
 if(session!==s||!/^[0-9a-f-]{36}$/i.test(factor)||!/^\d{6}$/.test(code))return false;
 if(!await renovar())return false;
 const path='/auth/v1/factors/'+encodeURIComponent(factor),t=s.access_token;
 const c=await api('POST',path+'/challenge',{},t),v=await api('POST',path+'/verify',{challenge_id:c.id,code},t);
 if(session!==s||!v?.access_token||!v.refresh_token||exp(v)<=Date.now())return false;
 const u=await api('GET','/auth/v1/user',undefined,v.access_token);
 if(session!==s||u?.id!==s.user_id)return false;
 s.access_token=v.access_token;s.refresh_token=v.refresh_token;s.expira=exp(v);U().regravar(s.user_id,s.refresh_token).catch(()=>{});
 return await api('POST','/rest/v1/rpc/talent_vault_mfa_verificada',{},s.access_token)===true;
}
let renovando=null;
async function renovar(){
 const s=session;if(!s)return false;
 if(s.expira-Date.now()>120000)return true;
 if(renovando)return renovando;
 renovando=(async()=>{
  try{
   const g=await U().atual(s.user_id).catch(()=>null);if(g)s.refresh_token=g;   // o app pode ter girado o token
   const novo=await api('POST','/auth/v1/token?grant_type=refresh_token',{refresh_token:s.refresh_token});
   if(session!==s||novo?.user?.id!==s.user_id||!novo.access_token||!novo.refresh_token)return false;
   s.access_token=novo.access_token;s.refresh_token=novo.refresh_token;s.expira=exp(novo);U().regravar(s.user_id,s.refresh_token).catch(()=>{});
   return true;
  }catch(e){return !!e.rede&&s.expira>Date.now()}
  finally{setTimeout(()=>{renovando=null})}
 })();
 return renovando;
}
function sessaoTerminou(){salaLimpar();monErro=null;session=null;last=null;mon=null;gav=null;generation++;shell=null;porta('Sua sessão terminou','Entre de novo para continuar. Nenhum dado ficou na tela.',[['Entrar de novo',irParaEntrada,'primary']])}
// Sair encerra a sessão da conta neste aparelho (é a mesma do app) e apaga o acesso salvo, como o "Sair" do app.
async function sair(s=session){
 session=null;last=null;mon=null;gav=null;generation++;shell=null;veuLigar(true,'Saindo…');
 if(s)try{await api('POST','/auth/v1/logout?scope=local',{},s.access_token)}catch(_){}
 try{await U().apagar()}catch(_){}
 location.replace(location.pathname);
}
function abrirPerfil(){
 const d=n('dialog',null,'sair perfil'),cab=n('header');
 cab.append(n('h2','Meu perfil'),button('Fechar',()=>d.close()));
 d.append(cab,n('strong',session.email||'Conta DASSH'),n('p',PAPEL[session.papel]||''));
 if(['proprietario','auditor'].includes(session.papel))d.append(button('Autenticador do Back-office',()=>{d.close();codigoDialogo()}));
 if(['proprietario','administrador'].includes(session.papel)){
  d.append(n('p','O Estúdio usa uma confirmação própria para administrar máquinas e pacotes.','faint small'));
  for(const [t,q] of [['Perfil, segurança e sessões do Estúdio','perfil'],['Central de atualizações','versoes']]){
   const a=n('a',t,'botao');a.href='controle.html?'+q+'=1';a.target='_blank';a.rel='noopener';d.append(a);
  }
 }
 d.append(button('Sair desta conta',()=>{d.close();confirmarSair()}));
 d.addEventListener('close',()=>d.remove(),{once:true});document.body.append(d);d.showModal();
}
function confirmarSair(){
 const d=n('dialog',null,'sair');d.append(n('h2','Sair do Back-office?'),n('p','A sessão é a mesma do app do Talent: sair aqui também sai do app neste aparelho.','faint small'));
 const a=n('div',null,'porta-acoes');a.append(button('Sair',()=>{d.close();sair()},'primary'),button('Ficar',()=>d.close()));d.append(a);
 d.addEventListener('close',()=>d.remove(),{once:true});document.body.append(d);d.showModal();
}
// ---- porta: cartão simples no lugar da casca (autenticador, recusa, falha). Nunca mostra dado do painel.
function cartaoPorta(titulo,texto){
 shell=null;root.className='porta';root.removeAttribute('aria-busy');
 const c=n('section',null,'porta-c'),m=n('span',null,'marca-bo'),img=n('img'),t=n('span','DASSH Back-office');img.src='/gestao/backoffice/marca.svg';img.alt='';m.append(img,t);
 c.append(m,n('h1',titulo));if(texto)c.append(n('p',texto,'faint'));
 root.replaceChildren(c);clearTimeout(veuTimer);veu.classList.remove('on');return c;
}
function porta(titulo,texto,botoes=[]){
 const c=cartaoPorta(titulo,texto),a=n('div',null,'porta-acoes');
 for(const [rot,acao,cls] of botoes){if(typeof acao==='string'){const l=n('a',rot,'botao'+(cls?' '+cls:''));l.href=acao;a.append(l)}else a.append(button(rot,acao,cls))}
 c.append(a);const r=n('p',null,'porta-rodape'),l=n('a','Termos');l.href='/gestao/termos/';const pv=n('a','Privacidade');pv.href='/gestao/privacidade/';r.append(l,' · ',pv);c.append(r);
}
function portaMfa(s){
 const c=cartaoPorta('Confirme sua identidade','O Back-office pede o código do autenticador uma vez por sessão. Depois disso o app também fica confirmado.');
 const host=n('div',null,'porta-mfa');c.append(host);
 const a=n('div',null,'porta-acoes');a.append(button('Sair',()=>sair(s)));c.append(a);
 window.TalentMfa.mount(host,s,api,false,ok=>{if(ok&&session===s)entrarNoConsole()},{titulo:'Código do autenticador',status:'Abra o aplicativo autenticador e digite o código de 6 dígitos.',botao:'Entrar no Back-office'});
 host.querySelector('input')?.focus();
}
// Código do autenticador: cada administrador liga ou desliga aqui dentro. Ligar só vale depois de um código aceito.
async function codigoDialogo(){
 const s=session;if(!s)return;
 const d=n('dialog',null,'sair'),corpo=n('div',null,'porta-mfa'),aviso=n('p','Consultando…','faint small'),a=n('div',null,'porta-acoes');aviso.setAttribute('role','status');
 a.append(button('Fechar',()=>d.close()));d.append(n('h2','Código do autenticador'),aviso,corpo,a);d.addEventListener('close',()=>d.remove(),{once:true});document.body.append(d);d.showModal();
 const pedir=v=>api('POST','/rest/v1/rpc/dassh_admin_codigo',v==null?{}:{p_exigir:v},s.access_token);
 const mudar=async v=>{aviso.textContent='Salvando…';for(const b of corpo.querySelectorAll('button'))b.disabled=true;try{mostrar(await pedir(v))}catch(e){aviso.textContent='Não foi salvo: '+motivo(e)+'.';for(const b of corpo.querySelectorAll('button'))b.disabled=false}};
 const provar=v=>{corpo.replaceChildren();aviso.textContent=v?'Cadastre o aplicativo e digite o código. Só fica ligado depois de um código aceito.':'Para desligar, digite o código atual.';
  window.TalentMfa.mount(corpo,s,api,false,ok=>{if(ok&&session===s)mudar(v)},{titulo:'Aplicativo autenticador',status:'Google Authenticator, Microsoft Authenticator ou Senhas da Apple.',botao:'Confirmar código'})};
 function mostrar(r){
  aviso.textContent=r.exige?'Ligado: o Back-office pede o código a cada sessão nova.':'Desligado: você entra só com Google, GitHub ou e-mail e senha.';
  corpo.replaceChildren(button(r.exige?'Desligar':'Ligar',()=>r.confirmado?mudar(!r.exige):provar(!r.exige),r.exige?'':'primary'));
 }
 try{await renovar();mostrar(await pedir())}catch(e){aviso.textContent='Não foi possível consultar: '+motivo(e)+'.'}
}
// ====== o console ======
// A tela nasce uma vez; cada atualização compara o que mudou e mexe só nisso (morph). As páginas estão em telas.js.
const BATIDA=1600; // ms — igual a --batida (1,6 s) em admin.css
const ICONE={code:'M4 5h16v14H4zM9 10l-2 2 2 2M15 10l2 2-2 2',codepedidos:'M5 4h14v16H5zM9 12l2 2 4-4',codeclientes:'M12 5a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM5 20c0-4 3-6 7-6s7 2 7 6',codeuso:'M4 20h16M7 17v-5M12 17V6M17 17v-8',codemonitor:'M3 12h4l2.5-6 4 12 2.5-6h5',sala:'M2 4h20v14H2zM8 21h8M12 18v3M4 11h4l2-4 4 8 2-4h4',maquinas:'M3 3h18v7H3zM3 14h18v7H3zM6 6h2M6 17h2',esteiras:'M3 3h6v6H3zM15 15h6v6h-6zM9 6h9v9',painel:'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',incidentes:'M12 4l9 16H3zM12 10v4M12 17h.01',equipe:'M9 5a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM3 19c0-4 3-5 6-5s6 1 6 5M18 8v6M15 11h6',front:'M3 5h18v14H3zM3 9h18',api:'M8 7l-5 5 5 5M16 7l5 5-5 5',banco:'M5 6c0-3 14-3 14 0s-14 3-14 0v12c0 3 14 3 14 0V6M5 12c0 3 14 3 14 0',conexoes:'M9 8H7a4 4 0 0 0 0 8h2M15 8h2a4 4 0 0 1 0 8h-2M9 12h6',externos:'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18',seguranca:'M12 3l7 3v6c0 4-3 7-7 9-4-2-7-5-7-9V6z',backoffice:'M4 5h16v11H4zM9 20h6M12 16v4',robos:'M6 9h12v9H6zM12 5v4M10 13h.01M14 13h.01',vagas:'M4 8h16v11H4zM9 8V5h6v3',clientes:'M12 5a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM5 20c0-4 3-6 7-6s7 2 7 6',financeiro:'M3 6h18v12H3zM3 10h18M7 15h3',menu:'M4 7h16M4 12h16M4 17h16'};
function icone(id){const ns='http://www.w3.org/2000/svg',s=document.createElementNS(ns,'svg'),p=document.createElementNS(ns,'path');s.setAttribute('viewBox','0 0 24 24');s.setAttribute('aria-hidden','true');for(const [k,v] of [['d',ICONE[id]],['fill','none'],['stroke','currentColor'],['stroke-width','1.7'],['stroke-linecap','round'],['stroke-linejoin','round']])p.setAttribute(k,v);s.append(p);return s}
// endereço de cada página: /gestao/backoffice/#/<projeto ou todos>/<página>; os endereços antigos continuam valendo
const hashDe=(id,p=proj)=>'#/'+p+'/'+id;
function lerEndereco(){const [,p='todos',x='']=location.hash.match(/^#\/([a-z0-9-]+)(?:\/([a-z]+))?/)||[],id=ANTIGAS[x]||x;return{p,id:VISTAS[id]&&podeVer(id)?id:'painel'}}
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
const barra=(p,nivel)=>{const b=n('div',null,'barra '+(nivel||'ok')),i=n('i');i.style.width=Math.max(0,Math.min(100,p))+'%';b.append(i);return b};
const link=(t,href)=>{const a=n('a',t,'ext');a.href=href;a.target='_blank';a.rel='noopener noreferrer';return a};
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
 for(const k of [3,6]){const b=n('section',null,'bl');b.append(esq('160px','14px'));for(let i=0;i<k;i++)b.append(esq('100%','20px'));c.append(b)}return c}
const veu=document.getElementById('veu'),veuTexto=document.getElementById('veu-texto');
function veuLigar(on,texto){clearTimeout(veuTimer);if(on){if(texto)veuTexto.textContent=texto;veu.classList.add('on');sincronizar()}else{veuTimer=setTimeout(()=>veu.classList.remove('on'),240)}}
// ---- motivo legível do erro
const motivo=e=>e&&e.message?e.message:'Não foi possível consultar os dados.';
// ---- sondas do navegador: tudo na mesma origem do painel (a política de segurança só permite essas) e o login do Supabase
async function sonda(nome,url,o={}){const t0=performance.now();try{const r=await fetch(url,{cache:'no-store',headers:o.headers,signal:AbortSignal.timeout(8000)});const txt=o.texto?await r.text():null;return{nome,url:o.rotulo||url,ok:r.ok,status:r.status,ms:Math.round(performance.now()-t0),txt}}catch(e){return{nome,url:o.rotulo||url,ok:false,status:0,ms:Math.round(performance.now()-t0),erro:e&&e.name==='TimeoutError'?'Sem resposta em 8 s':'Sem conexão'}}}
async function sondar(){
 if(probing)return;probing=true;
 try{
  const [site,app,sw,man,st,api_]=await Promise.all([sonda('Site','/',{rotulo:'dassh.com.br'}),sonda('App do Talent','/talent/app/index.html',{texto:1,rotulo:'dassh.com.br/talent/app/'}),sonda('Service worker','/talent/app/sw.js',{texto:1,rotulo:'dassh.com.br/talent/app/sw.js'}),sonda('Manifesto do app','/talent/app/manifest.webmanifest',{rotulo:'dassh.com.br/talent/app/manifest'}),sonda('Status do Code','/code/status/',{rotulo:'dassh.com.br/code/status/'}),sonda('Banco e login (Supabase)',NUVEM+'/auth/v1/health',{headers:{apikey:NUVEM_CHAVE},rotulo:'hxrdhetvrejiyrfdcfjo.supabase.co'})]);
  let reg=null;try{if('serviceWorker' in navigator)reg=await navigator.serviceWorker.getRegistration('/talent/app/')}catch(_){}
  const htmlApp=app.txt||'',txtSw=sw.txt||'';
  probes={em:Date.now(),lista:[site,app,sw,man,st,api_],
   appVersao:(htmlApp.match(/app\.js\?v=(\d+)/)||[])[1]||null,
   appScripts:(htmlApp.match(/<script[^>]+src="/g)||[]).length,
   swVersao:(txtSw.match(/VERSAO\s*=\s*'([^']+)'/)||[])[1]||null,
   swAppVersao:(txtSw.match(/app\.js\?v=(\d+)/)||[])[1]||null,
   swNeste:reg?(reg.active?'ativo':reg.installing||reg.waiting?'instalando':'registrado'):'não instalado neste navegador'};
 }finally{probing=false}
}
function irPara(id,p=proj){const h=hashDe(id,p);if(location.hash!==h)location.hash=h;else aoTrocarEndereco()}
function aoTrocarEndereco(){if(!shell)return;const e=lerEndereco();if(e.id===tab&&e.p===proj&&shell.atual===e.p+e.id)return;salaLimpar();tab=e.id;proj=e.p;gav=null;document.body.classList.remove('menu');pintarCasca();render();window.scrollTo({top:0})}
addEventListener('hashchange',aoTrocarEndereco);
const PAPEL={proprietario:'Proprietário',auditor:'Auditor',administrador:'Administrador',gestor:'Gestor',leitura:'Só leitura'};
// ---- casca: a lateral nasce uma vez; trocar de página troca só o conteúdo
function garantirShell(){
 if(shell&&shell.conteudo.isConnected)return;
 root.className='bo';root.removeAttribute('aria-busy');
 const lateral=n('aside',null,'lateral'),marca=n('a',null,'marca-bo'),img=n('img');lateral.id='lateral';
 marca.href=hashDe('painel','todos');img.src='/gestao/backoffice/marca.svg';img.alt='';marca.append(img,n('span','DASSH Back-office'));
 const esc=n('label','Projeto','esc'),sel=n('select');sel.id='projeto';sel.onchange=()=>irPara(sel.value==='dominio'?'painel':tab,sel.value);esc.append(sel);
 const nav=n('nav',null,'nav');nav.setAttribute('aria-label','Páginas do Back-office');
 const links={};let grupo='',caixa;
 for(const [id,rot,g] of SECOES){if(!podeVer(id))continue;if(g!==grupo){grupo=g;caixa=n('div');caixa.dataset.g=g;caixa.append(n('p',g,'nav-g'));nav.append(caixa)}const a=n('a'),c=n('b');a.append(icone(id),n('span',rot),c);caixa.append(a);links[id]=a}
 if(['proprietario','administrador'].includes(session.papel)){
  const a=n('a');a.href='controle.html?versoes=1';a.target='_blank';a.rel='noopener';a.append(icone('maquinas'),n('span','Atualizações dos agentes'));
  nav.querySelector('[data-g="Infraestrutura"]')?.append(a);
 }
 const ab=n('div');ab.append(n('p','Abrir','nav-g'));for(const [t,h] of [['Estúdio','/estudio/app/'],['App do Talent',APP_URL],['App do Code','/code/app/']]){const a=n('a');a.href=h;a.append(n('span',t));ab.append(a)}nav.append(ab);
 const conta=n('div',null,'conta'),quem=n('div');quem.append(n('strong',session?.email||'Conta DASSH'),n('span',PAPEL[session?.papel]||''));conta.append(quem,button('Sair',confirmarSair));
 lateral.append(marca,esc,nav,conta);
 const principal=n('main',null,'principal'),topo=n('div',null,'topo'),menu=button(null,()=>document.body.classList.toggle('menu'),'menu-b'),tit=n('div'),h1=n('h1'),sub=n('p'),dir=n('div',null,'topo-d'),snap=n('span'),atualizar=button('Atualizar',()=>load(true));
 menu.append(icone('menu'));menu.setAttribute('aria-label','Abrir o menu');menu.setAttribute('aria-controls','lateral');tit.append(h1,sub);dir.append(snap,atualizar,button("Meu perfil",abrirPerfil,"meu-perfil"));topo.append(menu,tit,dir);
 const aviso=n('div',null,'aviso'),conteudo=n('div',null,'conteudo');aviso.hidden=true;conteudo.id='conteudo';principal.append(topo,aviso,conteudo);
 const fundo=n('div',null,'fundo'),gaveta=n('aside',null,'gaveta');fundo.onclick=()=>{gavetaFechar();document.body.classList.remove('menu')};gaveta.setAttribute('role','dialog');gaveta.setAttribute('aria-labelledby','gv-t');gaveta.inert=true;
 root.replaceChildren(lateral,principal,fundo,gaveta);
 shell={h1,sub,snap,aviso,conteudo,links,atualizar,sel,nav,fundo,gaveta,atual:null};pintarCasca();
}
function pintarCasca(){
 if(!shell)return;
 const ps=projetos();
 if(mon){
  if(proj!=='todos'&&!ps.some(p=>slug(p)===proj))proj='todos';
  const grupo=SECOES.find(x=>x[0]===tab)?.[2];
  if((grupo==='Estúdio'&&!doEstudio())||(grupo==='Talent'&&!doTalent())||(grupo==='Code'&&!doCode()))tab='painel';
  if(location.hash!==hashDe(tab))history.replaceState(null,'',location.pathname+hashDe(tab));
 }
 root.classList.toggle('em-sala',tab==='sala');
 const s=SECOES.find(x=>x[0]===tab);
 const dominio=proj==='dominio'&&tab==='painel';shell.h1.textContent=dominio?'Domínio':s[1];shell.sub.textContent=dominio?'dassh.com.br · infraestrutura e utilização':DESC[tab];document.title=s[1]+' · DASSH Back-office';
 const op=[['todos',session?.projetos?.includes('*')?'Todos os projetos':'Meus projetos'],...ps.map(p=>[slug(p),p])];
 if(shell.sel.dataset.op!==op.join()){shell.sel.dataset.op=op.join();shell.sel.replaceChildren(...op.map(([v,t])=>{const o=n('option',t);o.value=v;return o}))}shell.sel.value=proj;
 for(const [id,a] of Object.entries(shell.links)){a.href=hashDe(id);id===tab?a.hasAttribute('aria-current')||(a.setAttribute('aria-current','page'),requestAnimationFrame(()=>a.scrollIntoView({block:'nearest'}))):a.removeAttribute('aria-current');
  const q=!mon?0:id==='incidentes'?incDoProjeto().filter(x=>!x.resolvido_em).length:id==='painel'?0:itensDe(id).filter(i=>salaNivel(i)!=='ok').length,b=a.lastChild;b.textContent=q||'';b.className=id!=='incidentes'&&q?pior(itensDe(id)):'';if(q)b.title=q+(id==='incidentes'?' em aberto':' com problema');
  if(CODE_PAGINAS.includes(id)){const s=codeSelo(id);b.textContent=s?s[0]:'';b.className=s?s[1]:'';b.title=s?s[2]:''}}
 const t=shell.nav.querySelector('[data-g=Talent]');if(t)t.hidden=!doTalent();
 const k=shell.nav.querySelector('[data-g=Code]');if(k)k.hidden=!doCode();
 const u=shell.nav.querySelector('[data-g=Estúdio]');if(u)u.hidden=!doEstudio();
}
function entrarNoConsole(){
 const e=lerEndereco();tab=e.id;proj=e.p;if(location.hash!==hashDe(tab))history.replaceState(null,'',location.pathname+hashDe(tab));
 veuLigar(true,'Olá'+(session?.email?', '+session.email.split('@')[0]:'')+'!');
 garantirShell();load();
}
async function load(manual){
 const s=session,g=generation;if(!s||carregando)return;
 carregando=true;
 if(!await renovar()){carregando=false;if(session===s)sessaoTerminou();return}
 if(session!==s||g!==generation){carregando=false;return}
 garantirShell();
 if(manual)shell.atualizar.disabled=true;
 if(!last){shell.conteudo.replaceChildren(skeleton());sincronizar();veuLigar(false)} // o véu sai logo: quem espera vê o esqueleto
 try{
  const [foto]=await Promise.all([api('POST','/rest/v1/rpc/dassh_admin_retrato',{},s.access_token),monCarregar(s.access_token),equipeCarregar(s),codeCarregar(s.access_token)]);
  if(session!==s||g!==generation)return;
  if(!foto){session=null;porta('Acesso não confirmado','O banco não confirmou o seu papel ou o segundo fator nesta sessão. Entre de novo.',[['Entrar de novo',irParaEntrada,'primary']]);return}
  consultadoEm=Date.now();erroBg=null;last=foto;render();
  sondar().then(()=>{if(session===s&&g===generation)render()}).catch(()=>{});
 }catch(e){
  if(session!==s||g!==generation)return;
  if(e.status===401||e.status===403){sessaoTerminou();return}
  erroBg=motivo(e);
  if(last)render();else mostrarErroInicial();
 }finally{carregando=false;if(shell)shell.atualizar.disabled=false;veuLigar(false)}
}
function mostrarErroInicial(){const c=n('div'),b=bloco(c,'Consulta indisponível');b.append(n('p',erroBg+'. Nada foi alterado.','vazio'),button('Tentar de novo',()=>load(true),'primary'));shell.conteudo.replaceChildren(b);shell.snap.textContent=''}
function render(){
 if(!session||!last||!shell)return;
 const d=last.dados,atraso=Date.now()-Date.parse(last.atualizado_em)>600000;
 shell.snap.textContent=(atraso?'Atrasado: ':'Atualizado ')+ha(last.atualizado_em);shell.snap.className=atraso?'atraso':'';
 shell.aviso.hidden=!erroBg;
 if(erroBg)shell.aviso.replaceChildren(n('span','Não consegui atualizar agora: '+erroBg+'. Mostrando o que já estava aqui.'),button('Tentar de novo',()=>load(true)));else shell.aviso.replaceChildren();
 pintarCasca();
 const onde=proj+tab,mudou=shell.atual!==onde,novo=n('div',null,'conteudo');novo.id='conteudo';
 VISTAS[tab](novo,d,d.backoffice);
 if(!novo.childNodes.length)bloco(novo,'Sem dados').append(n('p','Este projeto ainda não tem dados nesta página.','vazio'));
 if(mudou){shell.conteudo.replaceChildren(...novo.childNodes);shell.conteudo.classList.remove('entra');void shell.conteudo.offsetWidth;shell.conteudo.classList.add('entra');shell.atual=onde}
 else{if(shell.conteudo.classList.contains('entra'))novo.classList.add('entra');morph(shell.conteudo,novo)}
 gavetaPintar();sincronizar();
}
// ---- leituras usadas nas telas
function nivelJobs(js){if(!js.length)return['neutro','Sem rotina'];const f=js.reduce((a,j)=>a+Number(j.falhas_24h||0),0);return f?['falha',f+' falha(s) em 24 h']:js.some(j=>!j.ativo)?['atencao','Desligado']:['ok',NIVEL.ok]}
// O robô só está "Funcionando" quando já enviou: rodar sem concluir nenhuma inscrição é Atenção.
function estadoRobo(ex,rb,ultima){
 const pl=rb.placar;if(ex.pausado)return['atencao','Pausado'];
 if(pl&&!Number(pl.enviadas))return['atencao',Number(pl.execucoes)?'Roda, mas ainda não enviou':'Ainda não rodou'];
 return rb.execucoes_24h>0||idadeMin(ultima)<=720?['ok',NIVEL.ok]:['atencao',ultima?'Sem rodar há '+Math.round(idadeMin(ultima)/60)+' h':'Ainda não rodou'];
}
// o radar grava o mesmo site com grafias diferentes ("gupy" e "Gupy"): soma numa linha só, a maior primeiro
function porPortal(o){const m=new Map();for(const [k,v] of Object.entries(o||{})){const c=k.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase(),a=m.get(c)||[k,0];if(k[0]!==k[0].toLowerCase())a[0]=k;a[1]+=Number(v);m.set(c,a)}return [...m.values()].sort((a,b)=>b[1]-a[1])}
// A leitura rápida atualiza a Sala técnica e as Esteiras. A coleta geral mantém sua cadência.
let lendoMeta=false;
setInterval(async()=>{
 if(lendoMeta||carregando||!session||!last||document.hidden||(tab!=='sala'&&(tab!=='esteiras'||!doEstudio()))||Date.now()-consultadoEm<12000)return;
 const s=session,g=generation;lendoMeta=true;
 try{
  const proxima=await api('POST','/rest/v1/rpc/dassh_monitor_painel',{},s.access_token);
  if(s===session&&g===generation&&!carregando&&['sala','esteiras'].includes(tab)&&proxima&&Date.parse(proxima.agora)>=Date.parse(mon?.agora||0)){
   mon=proxima;monErro=null;render();
  }
 }catch(e){if(s===session&&g===generation&&!carregando&&['sala','esteiras'].includes(tab)){if(e.status===401||e.status===403){sessaoTerminou();return}monErro=motivo(e);render()}}
 finally{lendoMeta=false}
},15000);
setInterval(()=>{if(session&&last&&!document.hidden)load()},60000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&session&&last&&Date.now()-consultadoEm>60000)load()});
sincronizar();
iniciar().catch(e=>porta('O Back-office não abriu direito',motivo(e)+'.',[['Tentar de novo',()=>location.reload(),'primary']]));
