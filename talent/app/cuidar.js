/* DASSH Talent — convites: quem cuida da minha busca, a página do convite e os perfis que a pessoa acompanha.
   Banco: talent_convite_*, talent_gestao_* e talent_gestao (uma porta só). Sem elas (404) nada aparece e nada dá erro.
   Só "Acompanhar": aqui não existe botão que escolha, responda ou desista por outra pessoa. */
window.TalentCuidar=(()=>{
 'use strict';
 const L=window.TalentCuidarLogica,RPC='/rest/v1/rpc/',GUARDA='dassh-talent:convite',CICLO=30000,POR_PAGINA=10,REGISTRO=5;
 const n=(t,v,c)=>{const e=document.createElement(t);if(v!=null)e.textContent=v;if(c)e.className=c;return e;};
 const bt=(t,c,fn)=>{const b=n('button',t,c);b.type='button';if(fn)b.onclick=fn;return b;};
 const P={ok:'M5 12l5 5 9-10',nao:'M6 6l12 12M18 6L6 18',seta:'M9 5l7 7-7 7',volta:'M14 5l-7 7 7 7',mais:'M12 5v14M5 12h14'};
 function ic(k){const NS='http://www.w3.org/2000/svg',s=document.createElementNS(NS,'svg'),p=document.createElementNS(NS,'path');s.setAttribute('viewBox','0 0 24 24');s.setAttribute('aria-hidden','true');p.setAttribute('d',P[k]);s.append(p);return s;}
 const TONS=['','b','c','d'],tom=t=>TONS[[...String(t||'')].reduce((a,x)=>a+x.codePointAt(0),0)%4];
 const av=(nome,c)=>n('span',L.iniciais(nome),'cg-av '+(c==null?tom(nome):c));
 const ui=()=>window.TalentPilot.ui;
 const card=(titulo,...x)=>{const s=n('section',null,'cg-card');if(titulo)s.append(n('h2',titulo));s.append(...x);return s;};
 function lista(itens,k='ok'){const u=n('ul',null,'cg-lista '+(k==='nao'?'nao':''));for(const t of itens){const li=n('li');li.append(ic(k),n('span',t));u.append(li);}return u;}
 function linha(avatar,titulo,sub,fim,fn){
  const e=fn?bt(null,'cg-linha',fn):n('div',null,'cg-linha'),t=n('span',null,'cg-txt');t.append(n('strong',titulo));if(sub)t.append(n('small',sub));if(avatar)e.append(avatar);e.append(t);if(fim)e.append(fim);return e;
 }
 const linhas=(...x)=>{const d=n('div',null,'cg-linhas');d.append(...x);return d;};
 function marcar(texto,aoMudar){const l=n('label',null,'cg-ck'),i=n('input');i.type='checkbox';i.onchange=()=>aoMudar(i.checked);l.append(i,n('span',texto));return {el:l,campo:i};}
 const NIVEIS=[['nunca','Nunca usou'],['estudei','Só estudou'],['pratica','Usou no trabalho'],['dominio','Domina']];
 const semBanco=e=>e?.status===404,semAcesso=e=>e?.status===403;

 /* ---------- convite guardado até a pessoa entrar (só nesta aba, por um dia) ---------- */
 function guardar(hash){const c=L.codigoDe(hash);if(!c||!String(hash).startsWith('#convite='))return false;try{sessionStorage.setItem(GUARDA,JSON.stringify({c,em:Date.now()}));}catch(_){return false;}return true;}
 function pendente(){try{const x=JSON.parse(sessionStorage.getItem(GUARDA)||'null');if(x&&Date.now()-x.em<86400000&&L.codigoDe('#'+x.c))return x.c;sessionStorage.removeItem(GUARDA);}catch(_){}return '';}
 function esquecer(){try{sessionStorage.removeItem(GUARDA);}catch(_){}}

 /* ---------- janelas curtas ---------- */
 function janela(rotulo){
  const d=n('dialog',null,'curta cg-curta');d.setAttribute('aria-label',rotulo);document.body.append(d);
  d.addEventListener('close',()=>d.remove(),{once:true});d.addEventListener('click',e=>{if(e.target===d)d.close();});return d;
 }
 function confirma(titulo,texto,sim){return new Promise(ok=>{
  const d=janela(titulo),l=n('div',null,'cg-dois');let r=false;
  l.append(bt('Voltar','btn claro',()=>d.close()),bt(sim,'btn ink',()=>{r=true;d.close();}));d.append(n('h2',titulo),n('p',texto,'faint'),l);d.addEventListener('close',()=>ok(r),{once:true});d.showModal();});}

 /* ---------- palco: a mesma tela dentro de uma janela cheia (quem já usa o app) ou na página (quem só cuida) ---------- */
 let vivo=null;
 function parar(){const p=vivo;vivo=null;if(p){p.fim=true;clearInterval(p.ciclo);if(p.dlg?.open)p.dlg.close();}}
 function palco(session,api,op){
  parar();
  const c={session,api,op,pilha:[],vez:0,fim:false,ciclo:null,aviso:null};vivo=c;
  c.pede=(f,corpo)=>api('POST',RPC+f,corpo||{},session.access_token);
  if(op.raiz){c.host=op.raiz;document.body.classList.remove('tm-mode','mobile-product','portal-product','mesa','pilot');document.body.classList.add('dentro');}
  else{
   const d=c.dlg=n('dialog',null,'cg-tela');d.setAttribute('aria-label',op.rotulo||'Convites');c.host=d;document.body.append(d);
   d.addEventListener('cancel',e=>{if(e.target===d&&c.pilha.length>1){e.preventDefault();voltar(c);}});
   d.addEventListener('close',()=>{d.remove();if(vivo===c)parar();op.fechou?.();},{once:true});d.showModal();
  }
  return c;
 }
 function dizer(c,texto){let t=c.host.querySelector('.cg-aviso');if(!t){t=n('div',null,'cg-aviso');t.setAttribute('role','status');c.host.append(t);}t.textContent=texto;t.hidden=false;clearTimeout(c.aviso);c.aviso=setTimeout(()=>{t.hidden=true;},4500);}
 function voltar(c){c.pilha.pop();const f=c.pilha.pop();if(f)ir(c,f);else if(c.dlg)c.dlg.close();}
 /** Troca a tela. monta(main, atual) — atual() fica falso quando a pessoa já saiu dela. */
 function ir(c,monta,op={}){
  if(c.fim)return;if(op.limpa)c.pilha=[];if(op.troca)c.pilha.pop();c.pilha.push(monta);clearInterval(c.ciclo);
  const id=++c.vez,atual=()=>!c.fim&&id===c.vez&&c.host.isConnected,main=n('main',null,'cg');c.host.replaceChildren(main);monta(main,atual);ui().alinhar(main);
  (c.dlg||window).scrollTo(0,0);const h=main.querySelector('h1');if(h){h.tabIndex=-1;h.focus({preventScroll:true});}
 }
 function topo(c,main,texto){
  const t=n('header',null,'cg-topo');
  if(c.pilha.length>1||c.dlg){const b=bt(null,'cg-volta',()=>voltar(c));b.append(ic('volta'),n('span',c.pilha.length>1?'Voltar':texto||'Fechar'));t.append(b);}
  else{t.append(window.TalentBrand.logo(),n('span',null,'esp'));if(c.op.sair)t.append(bt('Sair','btn peq',c.op.sair));}
  main.append(t);
 }
 /** Carrega com esqueleto; falha mostra o motivo e "Tentar de novo". */
 async function carregar(caixa,atual,busca,pinta,alturas=[2,96]){
  caixa.replaceChildren(ui().esqueleto(...alturas));ui().alinhar(caixa);
  try{const r=await busca();if(!atual())return;caixa.replaceChildren();pinta(r);}
  catch(e){if(!atual())return;caixa.replaceChildren();if(!pinta.erro?.(e))caixa.replaceChildren(ui().falha(e,()=>carregar(caixa,atual,busca,pinta,alturas)));}
 }
 /** Botão com trabalho: trava, mostra o que faz e volta ao normal. */
 async function fazendo(b,texto,f){const t=b.textContent;b.disabled=true;b.textContent=texto;b.classList.add('cg-indo');ui().alinhar(b);try{return await f();}finally{b.disabled=false;b.textContent=t;b.classList.remove('cg-indo');}}

 /* ==================== DONO: quem cuida da minha busca ==================== */
 function dono(session,api,op={}){const c=palco(session,api,{rotulo:'Quem cuida da minha busca',...op});ir(c,(m,a)=>telaCuidam(c,m,a));}
 function telaCuidam(c,main,atual){
  topo(c,main,'Perfil');main.append(n('h1','Quem cuida da minha busca'));const caixa=n('div',null,'cg-pilha');main.append(caixa);
  carregar(caixa,atual,()=>c.pede('talent_gestao_situacao'),s=>{if(!L.serve(s))throw Error('Resposta inválida do servidor.');c.sit=s;pintarCuidam(c,caixa,atual);},[3,130]);
 }
 function pintarCuidam(c,caixa,atual){
  const s=c.sit,livres=Math.max(0,s.limite-s.usados),grade=n('div',null,'cg-lugares');caixa.replaceChildren();
  const lugar=(a,nome,sub,fn,k='')=>{const b=bt(null,'cg-lugar '+k,fn);b.append(a,n('strong',nome),n('small',sub));grade.append(b);return b;};
  for(const p of s.pessoas)lugar(av(p.apelido),p.apelido,p.ativo?(p.ultimo_uso?'Usou '+L.quando(p.ultimo_uso):'Ainda não usou'):'Em pausa',()=>ir(c,(m,a)=>telaPessoa(c,m,a,p)));
  for(const v of s.convites)lugar(av(v.apelido,'c'),v.apelido,v.vencido?'Convite venceu':'Convite · '+L.prazo(v.vence_em).toLowerCase(),()=>ir(c,(m,a)=>telaConvitePendente(c,m,a,v)));
  if(livres){const a=n('span',null,'cg-av vaga');a.append(ic('mais'));lugar(a,'Convidar',L.plural(livres,'lugar livre','lugares livres'),()=>ir(c,(m,a)=>telaConvidar(c,m,a)),'livre');}
  if(grade.children.length)caixa.append(card(null,grade));
  if(!s.limite)caixa.append(card('Peça ajuda a quem você confia',n('p','Alguém da família ou um profissional pode acompanhar as suas vagas, sem a sua senha.','sub'),n('p','O seu plano não inclui convites. No Plus cabe 1 pessoa, no Pro cabem 2 e no Ilimitado, 5.','sub')));
  else if(!livres)caixa.append(n('p','Todos os lugares do seu plano estão em uso.','sub'));
  if(s.sugestoes?.length)caixa.append(cardSugestoes(c));
  if(s.pessoas.length||s.convites.length||s.limite){const hist=n('section',null,'cg-card');hist.append(n('h2','O que fizeram'));const corpo=n('div');hist.append(corpo);caixa.append(hist);registro(c,corpo,atual);}
  caixa.append(card('Ninguém além de você vê',lista(['Senhas e cofre','CPF, RG e documentos','Salário, plano e pagamento','A tela do robô'])));
 }
 function registro(c,corpo,atual){
  const caixa=linhas(),mais=bt('Ver mais','btn claro cg-mais'),pinta=r=>{for(const x of r)caixa.append(linha(av(x.quem),L.feito(x),x.quem+' · '+L.quando(x.quando)));mais.hidden=r.length<REGISTRO;ultimo=r[r.length-1]?.id;};let ultimo=null;
  mais.onclick=()=>fazendo(mais,'Buscando…',async()=>{try{const r=await c.pede('talent_gestao_registro',{p_limite:REGISTRO,p_antes:ultimo});if(atual())pinta(r||[]);}catch(e){if(atual())dizer(c,e.message);}});
  carregar(corpo,atual,()=>c.pede('talent_gestao_registro',{p_limite:REGISTRO}),r=>{if(!r?.length){corpo.append(n('p','Nada ainda. Cada acesso ao seu perfil aparece aqui por 12 meses.','sub'));return;}corpo.append(caixa,mais);pinta(r);},[2,52]);
 }
 function cardSugestoes(c){
  const s=n('section',null,'cg-card'),corpo=n('div',null,'cg-pilha');s.append(n('h2','Esperando o seu OK'),n('p','Só vale depois que você confirma.','sub'),corpo);
  for(const x of c.sit.sugestoes){
   const q=n('div',null,'cg-sug'),SL=window.TalentSaberLogica,perg=(L.SIMNAO.find(y=>y[0]===x.assunto)||[])[1]||SL.rotuloDe(x.assunto),dois=n('div',null,'cg-dois');
   const decide=aceita=>async()=>{
    q.hidden=true;c.sit.sugestoes=c.sit.sugestoes.filter(y=>y!==x);s.hidden=!c.sit.sugestoes.length;
    try{await c.pede('talent_gestao_decidir',{p_id:x.id,p_aceita:aceita});dizer(c,aceita?'Confirmado. O robô já pode usar.':'Recusado. Nada foi gravado.');}
    catch(e){c.sit.sugestoes.push(x);q.hidden=s.hidden=false;dizer(c,e.message);}
   };
   dois.append(bt('Está certo','btn lime',decide(true)),bt('Não é isso','btn claro',decide(false)));q.setAttribute('role','group');q.setAttribute('aria-label',perg);
   q.append(n('strong',perg),n('p',SL.mostrar({assunto:x.assunto,valor:x.valor}).texto),n('small','Sugestão de '+x.quem+' · '+L.quando(x.quando)),dois);corpo.append(q);
  }
  return s;
 }
 function telaConvidar(c,main,atual,antes={}){
  topo(c,main);main.append(n('h1','Convidar alguém'));
  const f=n('form',null,'cg-pilha'),campo=(rot,tipo,auto,v)=>{const l=n('label',null,'cg-campo'),i=n('input',null,'campo');i.type=tipo;i.autocomplete=auto;i.maxLength=tipo==='email'?254:40;i.value=v||'';l.append(n('span',rot),i);return [l,i];};
  const [le,email]=campo('E-mail de quem você vai convidar','email','off',antes.email),[ln,nome]=campo('Nome de quem você vai convidar','text','off',antes.nome);email.inputMode='email';email.autocapitalize='none';
  const erro=n('p','','erro'),vai=bt('Criar convite','btn lime grande');erro.setAttribute('role','alert');vai.type='submit';f.noValidate=true;let acordo=false;
  const ck=marcar('Quero compartilhar minha busca com esta pessoa. Posso tirar o acesso quando quiser.',v=>{acordo=v;erro.textContent='';});
  f.append(card(null,ln,le),card('Esta pessoa vai poder',lista(['Ver suas vagas e inscrições','Ver as vagas do Match e as notas','Ver o que o robô está fazendo','Sugerir informações, que só valem com o seu OK'])),ck.el,erro,vai);
  f.onsubmit=async ev=>{
   ev.preventDefault();if(vai.disabled)return;
   const falta=L.falta({email:email.value,nome:nome.value,acordo},c.session.email);
   if(falta){erro.textContent=falta[1];({email,nome,acordo:ck.campo})[falta[0]].focus();return;}
   erro.textContent='';
   await fazendo(vai,'Criando…',async()=>{
    try{
     const r=await c.pede('talent_convite_criar',{p_email:L.limpo(email.value),p_apelido:L.limpo(nome.value),p_nivel:'acompanhar',p_de_acordo:true});if(!atual())return;
     if(r?.estado==='ok'&&L.codigoDe('#'+r.codigo)){c.sit=null;const dado={id:r.id,apelido:L.limpo(nome.value),vence_em:r.vence_em,link:L.linkDe(r.codigo,location.href)};ir(c,(m,a)=>telaLink(c,m,a,dado),{troca:true});return;}
     erro.textContent=L.recusa(r?.estado);
    }catch(e){if(atual())erro.textContent=e.codigo==='P0001'?'O seu plano não tem lugar livre para mais uma pessoa.':e.message;}
   });
  };
  main.append(f);
 }
 function telaLink(c,main,atual,v){
  topo(c,main);main.append(n('h1','Convite pronto para '+L.primeiro(v.apelido)),n('p','Só abre com o e-mail convidado. '+L.prazo(v.vence_em)+'.','sub'));
  const texto=L.mensagem(v.apelido,v.link),caixa=n('div',v.link.replace(/^https?:\/\//,''),'cg-link'),dois=n('div',null,'cg-dois'),msg=n('p',texto,'sub cg-msg');
  const copiar=async t=>{try{await navigator.clipboard.writeText(t);return true;}catch(_){const s=getSelection(),r=document.createRange();r.selectNodeContents(caixa);s.removeAllRanges();s.addRange(r);return false;}};
  const bc=bt('Copiar link','btn claro',async()=>{const ok=await copiar(v.link);bc.textContent=ok?'Copiado':'Selecionado';setTimeout(()=>{bc.textContent='Copiar link';},2000);});
  dois.append(bt('Enviar','btn lime',async()=>{
   if(navigator.share){try{await navigator.share({text:texto});return;}catch(e){if(e.name==='AbortError')return;}}
   window.open('https://wa.me/?text='+encodeURIComponent(texto),'_blank','noopener,noreferrer');}),bc);
  main.append(card(null,caixa,dois,n('p','O link aparece só agora. Se perder, cancele e crie outro.','sub')),card('Mensagem',msg),bt('Pronto','btn ink grande',()=>voltar(c)),cancelar(c,v));
 }
 const cancelar=(c,v)=>bt('Cancelar convite','cg-tirar',async ev=>{
  if(!await confirma('Cancelar este convite?','O link deixa de abrir na hora.','Cancelar convite'))return;
  await fazendo(ev.target,'Cancelando…',async()=>{try{await c.pede('talent_gestao_tirar',{p_id:v.id});voltar(c);dizer(c,'Convite cancelado.');}catch(e){dizer(c,e.message);}});});
 function telaConvitePendente(c,main,atual,v){
  topo(c,main);main.append(n('h1','Convite para '+v.apelido),n('p',v.email+' · '+L.prazo(v.vence_em),'sub'),
   card('Perdeu o link?',n('p','Por segurança, ele aparece uma vez só. Crie outro para o mesmo e-mail e o anterior deixa de valer.','sub'),bt('Criar outro link','btn lime',()=>ir(c,(m,a)=>telaConvidar(c,m,a,{email:v.email,nome:v.apelido})))),cancelar(c,v));
 }
 function telaPessoa(c,main,atual,p){
  topo(c,main);const cab=n('div',null,'cg-quem'),t=n('div');t.append(n('h1',p.apelido),n('p','Desde '+L.data(p.desde)+(p.ultimo_uso?' · usou '+L.quando(p.ultimo_uso):' · ainda não usou'),'sub'));cab.append(av(p.apelido),t);main.append(cab);
  if(!p.ativo)main.append(card('Acesso em pausa',n('p','O seu plano atual comporta menos pessoas. Ninguém foi apagado: o acesso volta se você mudar de plano ou liberar um lugar.','sub')));
  main.append(card(L.primeiro(p.apelido)+' pode',lista(['Ver suas vagas, inscrições e o Match','Ver o que o robô está fazendo','Sugerir informações para você confirmar'])),card('Não vê',lista(['Senhas e documentos','Salário, plano e pagamento'],'nao')),
   bt('Tirar o acesso agora','cg-tirar',async ev=>{
    if(!await confirma('Tirar o acesso de '+L.primeiro(p.apelido)+'?','Vale na hora. Para voltar, você precisa convidar de novo.','Tirar o acesso'))return;
    await fazendo(ev.target,'Tirando…',async()=>{try{await c.pede('talent_gestao_tirar',{p_id:p.id});voltar(c);dizer(c,'Acesso retirado.');}catch(e){dizer(c,e.message);}});}));
 }

 /* ==================== CONVIDADO: a página do convite ==================== */
 function capa(raiz,titulo,texto,op={}){
  const m=n('main',null,'cg-convite'),a=n('header',null,'cg-arte'),b=n('div',null,'cg-baixo');a.append(window.TalentBrand.logo());
  if(op.de){const par=n('div',null,'cg-par');par.setAttribute('aria-hidden','true');par.append(av(op.de,''),n('span','Você','cg-av voce'));a.append(par);}
  a.append(n('h1',titulo),n('p',texto));m.append(a,b);raiz.replaceChildren(m);scrollTo(0,0);return b;
 }
 const rodape=()=>{const r=n('div',null,'rodape');for(const [t,h] of [['Termos','/talent/termos/'],['Privacidade','/talent/privacidade/']]){const x=n('a',t);x.href=h;r.append(x);}return r;};
 /** Antes do login. op: {api, entrar(info, cadastro), desistir()} */
 async function convite(raiz,op){
  const codigo=pendente();if(!codigo)return op.desistir();
  document.body.classList.remove('dentro','tm-mode','mobile-product','portal-product','mesa');
  capa(raiz,'Abrindo o seu convite','Só um instante.').append(ui().esqueleto(3,48));ui().alinhar(raiz);
  let v;try{v=await op.api('POST',RPC+'talent_convite_ver',{p_codigo:codigo});}
  catch(e){if(semBanco(e)){esquecer();return op.desistir();}capa(raiz,'Não foi possível abrir o convite',e.message).append(bt('Tentar de novo','btn lime grande',()=>convite(raiz,op)));return;}
  if(!v||typeof v!=='object'||!v.estado){esquecer();return op.desistir();}
  if(v.estado!=='ok'){const [t,x]=L.porque(v.estado);esquecer();capa(raiz,t,x).append(bt('Entrar no Talent','btn lime grande',()=>op.desistir()));return;}
  const de=v.de||'Alguém',b=capa(raiz,de+' convidou você para acompanhar a busca de vagas','Convite para '+v.email+' · até '+L.data(v.vence_em).replace(/ /g,'\u00a0'),{de}),s=n('div',null,'sociais');
  s.append(bt('Criar meu cadastro','btn lime grande',()=>op.entrar(v,true)),bt('Já tenho conta','btn claro grande',()=>op.entrar(v,false)));
  b.append(lista(['Veja as vagas e as inscrições de '+de,'Acompanhe o que o robô está fazendo','Sugira informações que ajudam '+de]),s,n('p','Grátis para você. Senhas, documentos e salário não aparecem.','nota'),rodape());
 }
 /** Depois do login: combina e aceita. */
 function telaAceite(c,main,atual){
  const codigo=pendente(),caixa=n('div',null,'cg-pilha');main.classList.add('solo');topo(c,main,'Agora não');main.append(caixa);
  const recusou=e=>{
   const [t,x,acao]=L.porque(e);caixa.replaceChildren(n('h1',t),n('p',x,'sub'));if(acao!=='trocar'&&acao!=='tentar')esquecer();
   if(acao==='trocar')caixa.append(bt('Trocar de conta','btn lime grande',()=>c.op.trocar()),n('p','Só usa este e-mail? Peça um convite novo a quem mandou.','nota'));
   if(acao==='tentar')caixa.append(bt('Tentar de novo','btn lime grande',()=>ir(c,(m,a)=>telaAceite(c,m,a),{troca:true})));
   if(acao==='perfis'||acao==='entrar')caixa.append(bt(c.op.raiz&&!c.temPerfis?'Voltar para a entrada':'Continuar','btn lime grande',()=>depois(c)));
  };
  const pinta=v=>{
   if(v?.estado!=='ok')return recusou(v?.estado);
   const de=v.de||'esta pessoa',par=n('div',null,'cg-par');par.setAttribute('aria-hidden','true');par.append(av(de,''),av(c.session.nome||c.session.email,'b'));
   const erro=n('p','','erro'),vai=bt('Aceitar e começar','btn lime grande');erro.setAttribute('role','alert');vai.disabled=true;
   const ck=marcar('Vou usar os dados só para ajudar '+de+', sem copiar nem repassar. Sei que '+de+' vê quando eu uso o perfil.',x=>{vai.disabled=!x;});
   vai.onclick=()=>fazendo(vai,'Aceitando…',async()=>{
    try{const r=await c.pede('talent_convite_aceitar',{p_codigo:codigo,p_de_acordo:true});if(!atual())return;
     if(r?.estado==='ok'||r?.estado==='ja_cuida'){esquecer();c.pede('talent_papel_marcar',{p_papel:'cuido'}).catch(()=>{});return telaListaOuPerfil(c,r.perfil);}
     recusou(r?.estado);
    }catch(e){if(atual())erro.textContent=e.message;}
   });
   caixa.append(par,n('h1','Falta combinar com '+de),card('Você vai poder',lista(['Ver as vagas e as inscrições de '+de,'Ver o Match e o robô','Sugerir informações, que '+de+' confirma'])),card('Você não vai ver',lista(['Senhas e documentos','Salário, plano e pagamento'],'nao')),ck.el,erro,vai);
  };
  pinta.erro=e=>{if(!semBanco(e))return false;esquecer();depois(c);return true;};
  carregar(caixa,atual,()=>c.pede('talent_convite_ver',{p_codigo:codigo}),pinta,[4,90]);
 }
 function depois(c){if(c.dlg)c.dlg.close();else if(c.temPerfis)telaListaOuPerfil(c);else c.op.sair();}

 /* ==================== CONVIDADO: perfis que você cuida ==================== */
 function telaListaOuPerfil(c,perfil){
  ir(c,(m,a)=>{
   const caixa=n('div',null,'cg-pilha');topo(c,m,'Voltar ao meu perfil');m.append(caixa);
   carregar(caixa,a,()=>c.pede('talent_gestao_situacao'),s=>{
    if(!L.serve(s))throw Error('Resposta inválida do servidor.');
    c.cuido=s.cuido;c.temPerfis=!!s.cuido.length;const x=s.cuido.find(y=>y.perfil===perfil)||(s.cuido.length===1&&perfil!==null?s.cuido[0]:null);
    if(x?.ativo)return ir(c,(m2,a2)=>telaDentro(c,m2,a2,x),{limpa:true});
    caixa.append(n('h1','Perfis que você cuida'));
    if(!s.cuido.length)caixa.append(n('p','Você não acompanha ninguém agora. O convite sempre vem do dono do perfil.','sub'));
    for(const y of s.cuido){const cx=n('section',null,'cg-card');cx.append(linhas(linha(av(y.nome),y.nome,y.ativo?'Você acompanha desde '+L.data(y.desde):'Em pausa pelo plano de '+L.primeiro(y.nome),y.ativo?ic('seta'):null,y.ativo?()=>ir(c,(m2,a2)=>telaDentro(c,m2,a2,y)):null)));
     if(!y.ativo)cx.append(sairDoPerfil(c,y));caixa.append(cx);}
   },[2,84]);
  },{limpa:true});
 }
 const sairDoPerfil=(c,x)=>bt('Deixar de acompanhar '+L.primeiro(x.nome),'cg-tirar',async ev=>{
  const b=ev.currentTarget;if(!await confirma('Deixar de acompanhar '+L.primeiro(x.nome)+'?','Para voltar, você precisa de um convite novo.','Deixar de acompanhar'))return;
  b.closest('dialog.curta')?.close();try{await c.pede('talent_gestao_tirar',{p_id:x.id});telaListaOuPerfil(c,null);}catch(e){dizer(c,e.message);}});
 function trocar(c,x){
  const d=janela('Trocar de perfil'),l=linhas();d.append(n('h2','Perfis'),l);
  for(const y of c.cuido||[x]){const aqui=y.perfil===x.perfil,e=linha(av(y.nome),y.nome,y.ativo?'Você acompanha':'Em pausa',aqui?n('span','Aqui','cg-selo lime'):ic('seta'),()=>{d.close();if(!aqui&&y.ativo)ir(c,(m,a)=>telaDentro(c,m,a,y),{limpa:true});});if(aqui)e.setAttribute('aria-current','true');e.disabled=!y.ativo;l.append(e);}
  if(c.dlg)d.append(bt('Voltar ao meu perfil','btn ink',()=>{d.close();c.dlg.close();}));
  if(c.op.sair)d.append(bt('Sair da conta','btn claro',()=>{d.close();c.op.sair();}));
  d.append(sairDoPerfil(c,x));d.showModal();
 }
 const ABAS=[['resumo','Resumo'],['vagas','Inscrições'],['match','Match'],['sugerir','Sugerir']];
 function telaDentro(c,main,atual,x){
  const nome=L.primeiro(x.nome),faixa=bt(null,'cg-faixa',()=>trocar(c,x)),t=n('span',null,'cg-txt');t.append(n('small','Você está no perfil de'),n('strong',x.nome));faixa.append(av(x.nome,''),t,n('b','Trocar'));
  faixa.setAttribute('aria-label','Você está no perfil de '+x.nome+'. Trocar de perfil');main.before(faixa);
  const seg=n('div',null,'cg-abas'),corpo=n('div',null,'cg-pilha');seg.setAttribute('role','tablist');seg.setAttribute('aria-label','Partes do perfil de '+nome);corpo.id='cg-corpo';corpo.setAttribute('role','tabpanel');main.append(n('h1','A busca de '+nome),seg,corpo);
  const pede=(acao,dados)=>c.pede('talent_gestao',{p_perfil:x.perfil,p_acao:acao,p_dados:dados||{}});
  const acabou=e=>{if(!semAcesso(e))return false;clearInterval(c.ciclo);corpo.replaceChildren(card('O seu acesso terminou',n('p','Este perfil não está mais disponível para você.','sub'),bt('Ver os meus perfis','btn ink',()=>telaListaOuPerfil(c,null))));return true;};
  const bs={},guardado={};let aba='',vez=0;
  const abrir=k=>{if(k===aba)return;aba=k;const id=++vez,aqui=()=>atual()&&id===vez;for(const [q,b] of Object.entries(bs)){b.setAttribute('aria-selected',String(q===k));b.tabIndex=q===k?0:-1;}corpo.setAttribute('aria-labelledby',bs[k].id);clearInterval(c.ciclo);c.host.querySelector('.cg-aviso')?.remove();corpo.replaceChildren();({resumo,vagas,match,sugerir})[k](aqui);ui().alinhar(corpo);};
  for(const [k,r] of ABAS){const b=bs[k]=bt(r,'',()=>abrir(k));b.id='cg-aba-'+k;b.setAttribute('role','tab');b.setAttribute('aria-controls','cg-corpo');b.onkeydown=e=>{const d=e.key==='ArrowRight'?1:e.key==='ArrowLeft'?-1:0;if(!d)return;e.preventDefault();const i=(ABAS.findIndex(y=>y[0]===k)+d+ABAS.length)%ABAS.length;abrir(ABAS[i][0]);bs[ABAS[i][0]].focus();};seg.append(b);}
  const com=f=>{f.erro=acabou;return f;};
  const vagaLinha=(v,sub,fim)=>linha(av(v.empresa,'d'),v.vaga||'Vaga sem nome',[v.empresa,sub].filter(Boolean).join(' · '),fim);
  const nomes=l=>window.TalentTitulos.linhas(l||[]),portal=p=>window.TalentPilot.ui.portal(p);

  function resumo(aqui){
   const nums=n('div',null,'cg-nums'),robo=n('div'),ult=n('div');corpo.append(nums,robo,ult);const casas={};
   for(const [k,r] of [['inscricoes','inscrições'],['hoje','hoje'],['no_match','no Match']]){const s=n('span'),b=n('b','–');s.append(b,n('span',r));casas[k]=b;nums.append(s);}
   const pintaNums=r=>{guardado.resumo=r;for(const k in casas){const v=String(Number(r?.[k])||0);if(casas[k].textContent!==v)casas[k].textContent=v;}};
   const cartao=card('Robô',linhas(linha(n('span',null,'cg-luz'),'–','')));cartao.hidden=true;robo.append(cartao);
   const pintaRobo=r=>{
    guardado.robo=r;cartao.hidden=!r?.robo;if(!r?.robo)return;const A=window.TalentAoVivo.puras,s=r.agora||[],h=A.rodada(r),u=r.ultima;
    const [t,d]=s.length?[s.length>1?L.plural(s.length,'robô trabalhando','robôs trabalhando'):'Trabalhando agora',s.map(y=>y.empresa+', '+A.etapa(y.etapa)[0].toLowerCase()).join(' · ')]:r.pausado?['Em pausa','Nada é enviado durante a pausa']:[h?'Próxima rodada '+h:'Esperando a próxima rodada',u?.empresa?'Última: '+u.empresa+' · '+A.fim(u.resultado).toLowerCase():''];
    cartao.querySelector('.cg-luz').dataset.v=s.length?'1':'';const st=cartao.querySelector('strong'),sm=cartao.querySelector('small')||cartao.querySelector('.cg-txt').appendChild(n('small'));if(st.textContent!==t)st.textContent=t;if(sm.textContent!==d)sm.textContent=d;
   };
   if(guardado.resumo){pintaNums(guardado.resumo);pintaRobo(guardado.robo);}else{nums.setAttribute('aria-busy','true');nums.classList.add('esperando');}
   const erro=e=>{if(!aqui()||acabou(e))return;if(!guardado.resumo){clearInterval(c.ciclo);corpo.replaceChildren(ui().falha(e,()=>{aba='';abrir('resumo');}));}};
   const ler=async()=>{try{const [a,b]=await Promise.all([pede('ver_resumo'),pede('ver_robo')]);if(!aqui())return;nums.classList.remove('esperando');nums.removeAttribute('aria-busy');pintaNums(a);pintaRobo(b);}catch(e){erro(e);}};
   ler();c.ciclo=setInterval(()=>{if(!document.hidden&&aqui())ler();},CICLO);
   carregar(ult,aqui,()=>pede('ver_vagas',{limite:4}),com(r=>{const i=nomes(r?.itens);ult.append(card('Últimas inscrições',i.length?linhas(...i.map(v=>vagaLinha(v,L.quando(v.em)))):n('p','Nenhuma inscrição ainda.','sub')));}),[1,210]);
  }
  function vagas(aqui){
   let pula=0;const caixa=linhas(),mais=bt('Ver mais','btn claro cg-mais');
   const pinta=r=>{for(const v of nomes(r.itens))caixa.append(vagaLinha(v,[portal(v.portal),L.quando(v.em)].filter(Boolean).join(' · ')));pula+=(r.itens||[]).length;mais.hidden=!r.mais;};
   mais.onclick=()=>fazendo(mais,'Buscando…',async()=>{try{const r=await pede('ver_vagas',{limite:POR_PAGINA,pula});if(aqui())pinta(r);}catch(e){if(aqui()&&!acabou(e))dizer(c,e.message);}});
   const cx=n('div');corpo.append(cx);carregar(cx,aqui,()=>pede('ver_vagas',{limite:POR_PAGINA}),com(r=>{if(!r?.itens?.length){cx.append(card('Nenhuma inscrição ainda',n('p','Quando '+nome+' se inscrever, aparece aqui.','sub')));return;}cx.append(card(null,caixa,mais));pinta(r);}),[4,64]);
  }
  function match(aqui){
   const cx=n('div',null,'cg-pilha');corpo.append(cx);
   carregar(cx,aqui,()=>pede('ver_match',{limite:20}),com(r=>{if(!Array.isArray(r)||!r.length){cx.append(card('Nenhuma vaga esperando',n('p','Tudo o que chegou no Match já foi escolhido.','sub')));return;}
    cx.append(n('p','Quem escolhe é '+nome+'. Você pode comentar com '+nome+' as que achou boas.','sub'),card(null,linhas(...r.map(v=>{const nota=n('span',v.nota==null?'–':String(v.nota),'cg-selo'+(v.nota>=85?' lime':''));nota.setAttribute('aria-label','Nota '+(v.nota??'não informada'));return vagaLinha(v,[portal(v.portal),v.modalidade||v.local].filter(Boolean).join(' · '),nota);}))));}),[4,64]);
  }
  function sugerir(aqui){
   const SL=window.TalentSaberLogica,todas=[...[...SL.ferramentas].map(([k,f])=>['ferramenta:'+k,f.rotulo]),...[...SL.certificacoes].map(([k,f])=>['certificacao:'+k,f.rotulo])];
   const chapa=t=>t.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
   corpo.append(n('p',nome+' confirma antes de valer. Sugira só o que você sabe.','sub'));
   const enviar=async(assunto,valor,rotulo,alvo)=>{alvo.setAttribute('aria-busy','true');try{const r=await pede('sugerir',{assunto,valor});if(!aqui())return false;if(r?.estado!=='ok'){dizer(c,r?.estado==='muitas'?nome+' já tem muitas sugestões esperando. Tente mais tarde.':'Não dá para sugerir isto.');return false;}dizer(c,'Sugestão enviada para '+nome+'.');return true;}catch(e){if(aqui()&&!acabou(e))dizer(c,e.message);return false;}finally{alvo.removeAttribute('aria-busy');}};
   const escolha=(assunto,rotulo,ops)=>{
    const g=n('div',null,'cg-pergunta'),chips=n('div',null,'cg-chips');g.setAttribute('role','group');g.setAttribute('aria-label',rotulo);let certo=null;
    for(const [v,r] of ops){const b=bt(r,'chip',async()=>{if(g.getAttribute('aria-busy'))return;const antes=certo;certo=v;pinta();if(!await enviar(assunto,v,rotulo,g)){certo=antes;pinta();}});b.dataset.v=v;chips.append(b);}
    const pinta=()=>{for(const b of chips.children)b.setAttribute('aria-pressed',String(b.dataset.v===certo));};pinta();g.append(n('strong',rotulo),chips);return g;
   };
   const busca=n('input',null,'campo'),achados=n('div',null,'cg-achados'),escolhido=n('div'),st=n('p','','sub');busca.type='search';busca.placeholder='Ferramenta ou certificado';busca.setAttribute('aria-label','Ferramenta ou certificação');busca.autocomplete='off';st.setAttribute('role','status');st.hidden=true;let espera=null;
   busca.oninput=()=>{clearTimeout(espera);espera=setTimeout(()=>{const q=chapa(busca.value.trim());achados.replaceChildren();st.hidden=true;if(q.length<2)return;
    const l=todas.filter(y=>chapa(y[1]).includes(q)).sort((a,b)=>chapa(a[1]).indexOf(q)-chapa(b[1]).indexOf(q)||a[1].length-b[1].length).slice(0,6);
    if(!l.length){st.textContent='Não está na lista.';st.hidden=false;}
    for(const [k,r] of l)achados.append(bt(r,'chip',()=>{busca.value='';achados.replaceChildren();escolhido.replaceChildren(escolha(k,r,k.startsWith('ferramenta:')?NIVEIS:SL.SN));}));},150);};
   corpo.append(card('O que '+nome+' sabe usar',busca,achados,st,escolhido),card('Disponibilidade de '+nome,...L.SIMNAO.map(([k,r])=>escolha(k,r,SL.SN))));
  }
  abrir('resumo');
 }

 /* ==================== entradas ==================== */
 /** Quem não tem Talent próprio. op: {sair, trocar} */
 function start(raiz,session,api,op){const c=palco(session,api,{...op,raiz});c.temPerfis=!!op.temPerfis;if(pendente())ir(c,(m,a)=>telaAceite(c,m,a),{limpa:true});else telaListaOuPerfil(c);}
 /** Quem já usa o Talent e abriu um convite. */
 function aceitar(session,api,op){const c=palco(session,api,{rotulo:'Convite',...op});ir(c,(m,a)=>telaAceite(c,m,a));}
 function perfis(session,api,op={}){const c=palco(session,api,{rotulo:'Perfis que você cuida',...op});telaListaOuPerfil(c);}
 async function situacao(api,token){try{const s=await api('POST',RPC+'talent_gestao_situacao',{},token);return L.serve(s)?s:null;}catch(e){if(semBanco(e))return null;throw e;}}
 /** Linhas do Perfil. Só aparecem se o banco responder: antes dos convites existirem, nada muda na tela. */
 function entrada(root,row,session,api){
  const casa=n('div',null,'cg-entrada');root.append(casa);
  const ler=async()=>{let s=null;try{s=await situacao(api,session.access_token);}catch(_){return;}if(!casa.isConnected||!s)return;
   casa.replaceChildren();const r=row(casa,'user','Quem cuida da minha busca',L.resumo(s),()=>dono(session,api,{fechou:()=>{ler();r.btn.isConnected&&r.btn.focus({preventScroll:true});}}));
   if(s.sugestoes?.length)r.btn.classList.add('cg-pede');
   if(s.cuido.length)row(casa,'user','Perfis que você cuida',s.cuido.map(x=>L.primeiro(x.nome)).join(', '),()=>perfis(session,api,{fechou:ler}));};
  ler();
 }
 return Object.freeze({guardar,pendente,esquecer,convite,start,aceitar,perfis,dono,entrada,situacao,parar});
})();
