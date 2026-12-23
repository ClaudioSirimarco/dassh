/* Perfil Talent — privado. Dois blocos que não se misturam:
   · Meu perfil profissional = quem você é (talent_perfil_profissional; currículo, LinkedIn e o que você escreve).
   · Minha busca = o que você procura (talent_perfil_revisoes, uma revisão por gravação; os agentes leem a mais recente).
   Os níveis de vaga aceitos ficam só na busca. A cada gravação, nome/resumo/formação/certificações/competências do perfil
   são copiados para a revisão, para os agentes enxergarem o perfil íntegro. */
window.TalentProfile=(()=>{
const path='/rest/v1/talent_perfil_revisoes',PRO='/rest/v1/talent_perfil_profissional',n=(t,v,c)=>{const e=document.createElement(t);if(v!=null)e.textContent=v;if(c)e.className=c;return e};
const D=()=>window.TalentPerfilDados,UI=()=>window.TalentPerfilUI;
// Colunas que a busca grava (as mesmas do formulário). Usadas para copiar a última revisão quando só o perfil muda.
const REV_COLS=['nome','resumo','formacao','certificacoes','competencias','areas','niveis','regimes','modalidades','escopo','localidades','jornada','prioridades','exclusoes','salario_modo','clt_min','clt_max','pj_min','pj_max','cv_principal','cv_ia','resposta_empresa','resposta_indicacao','mba_concluido','candidaturas_automaticas','origem_distancia','raio_km','origem_lat','origem_lon','origem_geo_fonte','origem_geo_id'];
let generation=0,cleanup=null,home=null,changed=null,irParaPagina=null,destino='';
// [frente D] Busca e inscrição: funções puras (testadas em Node).
function normalizarTermos(lista){const out=[],seen=new Set();for(const raw of (Array.isArray(lista)?lista:String(lista??'').split(/[,;\n]/))){const t=String(raw??'').replace(/\s+/g,' ').trim().slice(0,60);const k=t.toLocaleLowerCase('pt-BR');if(t&&!seen.has(k)){seen.add(k);out.push(t);}if(out.length>=30)break;}return out;}
// Nulo = todos os portais ativos (inclui portais novos automaticamente).
function portaisPayload(marcados,catalogo){const ativos=(catalogo||[]).map(c=>c.codigo);const sel=ativos.filter(c=>marcados.has(c));return sel.length===ativos.length?null:sel;}
function portaisIniciais(salvo,catalogo){const ativos=(catalogo||[]).map(c=>c.codigo);return new Set(Array.isArray(salvo)?ativos.filter(c=>salvo.includes(c)):ativos);}
function garantirCss(){if(typeof document==='undefined')return;for(const href of ['escolha.css?v=1','perfil.css?v=2']){if(document.querySelector('link[href^="'+href.split('?')[0]+'"]'))continue;const l=document.createElement('link');l.rel='stylesheet';l.href=href;document.head.append(l);}}
// Linha do banco → perfil de trabalho (nulos viram vazio; itens de lista ganham todas as chaves).
const ITENS={experiencias:{empresa:'',cargo:'',inicio:'',fim:'',atual:false,local:'',descricao:'',tecnologias:[]},formacao:{instituicao:'',curso:'',inicio:'',fim:''},certificacoes:{nome:'',emissor:'',obtida_em:'',valida_ate:'',codigo:''},idiomas:{idioma:'',nivel:''}};
function proDeLinha(row){const P=D().PERFIL_VAZIO();if(!row||typeof row!=='object')return P;for(const k of Object.keys(P)){const v=row[k];if(v==null)continue;if(Array.isArray(P[k]))P[k]=Array.isArray(v)?v.slice():[];else if(k==='origem')P[k]=v&&typeof v==='object'?Object.assign({},v):{};else P[k]=v;}for(const [k,base] of Object.entries(ITENS))P[k]=P[k].filter(x=>x&&typeof x==='object').map(x=>Object.assign({},base,x,k==='experiencias'?{tecnologias:Array.isArray(x.tecnologias)?x.tecnologias.slice():[]}:{}));P.competencias=P.competencias.filter(x=>typeof x==='string');return P;}
// Sem a tabela nova (atualização do banco pendente): mostra o que a busca tem, só para leitura na prévia.
function proDeRevisao(p){const linhas=t=>String(t||'').split(/\n+/).map(x=>x.trim()).filter(Boolean);return proDeLinha({nome_exibicao:p?.nome||'',resumo:p?.resumo||'',formacao:linhas(p?.formacao).map(curso=>({curso})),certificacoes:linhas(p?.certificacoes).map(nome=>({nome})),competencias:String(p?.competencias||'').split(/[,;\n]/).map(x=>x.trim()).filter(Boolean)});}
const copia=o=>JSON.parse(JSON.stringify(o));
function esqueleto(){const s=n('div',null,'tp-shell tp-esq');s.setAttribute('aria-busy','true');s.setAttribute('aria-label','Carregando o perfil');const topo=n('div',null,'tp-esq-topo'),grade=n('div',null,'tp-esq-grade');topo.append(n('div',null,'tp-esq-capa'),n('div',null,'esq tp-esq-foto'),n('div',null,'esq tp-esq-nome'),n('div',null,'esq tp-esq-linha'),n('div',null,'esq tp-esq-linha curta'));for(let i=0;i<2;i++){const c=n('div',null,'tp-esq-sec');c.append(n('div',null,'esq tp-esq-cap'),n('div',null,'esq tp-esq-linha'),n('div',null,'esq tp-esq-linha'),n('div',null,'esq tp-esq-linha curta'));grade.append(c);}s.append(n('div',null,'esq tp-esq-tit'),topo,grade);return s;}
const reais=v=>Number(v).toLocaleString('pt-BR',{style:'currency',currency:'BRL',maximumFractionDigits:0});
function canLeave(){return !changed?.()||confirm('Sair sem salvar as alterações do perfil?');}
function clear(){generation++;cleanup?.();cleanup=home=changed=irParaPagina=null;}
async function mount(host,session,api,login,agents,pilot=false){
 clear();const id=generation;garantirCss();host.replaceChildren(esqueleto());
 if(!session||Date.now()>=session.expira){const b=n('button','Entrar com conta DASSH','btn lime');b.onclick=login;host.replaceChildren(n('h1','Seu perfil'),n('p','Entre com a conta para editar seu perfil.','faint'),b);return;}
 const request=(method,url,body,extra)=>api(method,url,body,session.access_token,extra);
 // Tudo em paralelo: busca, catálogo de portais, suporte às colunas novas e o perfil profissional.
 const extra=Promise.allSettled([request('GET','/rest/v1/talent_portais_catalogo?select=*&order=nome.asc'),request('GET',path+'?select=portais,termos_personalizados&limit=0')]);
 const ferrReq=Promise.allSettled([UI().lerFerramentas(request)]);
 const proReq=Promise.allSettled([request('POST','/rest/v1/rpc/talent_perfil_profissional_iniciar',{}).then(r=>{const row=Array.isArray(r)?r[0]:r;if(!row||typeof row!=='object'||!row.user_id)throw Error('sem perfil');return row;})]);
 let p,catalogo=[],buscaOk=false;try{const a=await request('GET',path+'?select=*&order=criado_em.desc,revisao.desc&limit=1');if(!Array.isArray(a))throw Error();p=a[0];const [c,probe]=await extra;if(c.status==='fulfilled'&&Array.isArray(c.value))catalogo=c.value.filter(x=>x&&x.codigo&&x.ativo!==false);buscaOk=probe.status==='fulfilled'&&Array.isArray(probe.value);}catch(e){if(id===generation){const tentar=n('button','Tentar de novo','btn lime');tentar.type='button';tentar.onclick=()=>mount(host,session,api,login,agents,pilot);host.replaceChildren(n('h1','Seu perfil'),n('p','Não foi possível carregar. Verifique a conexão.','erro'),tentar);}return;}
 const [pr]=await proReq,[fr]=await ferrReq;
 if(id!==generation)return;
 const proOk=pr.status==='fulfilled';
 const draft=proOk?proDeLinha(pr.value):proDeRevisao(p);let pro=copia(draft),proDirty=false;
 if(proOk&&!draft.nome_exibicao&&(p?.nome||session.nome)){draft.nome_exibicao=p?.nome||session.nome;}
 // Ferramentas e experiências (resposta global). Se o fim da configuração inicial não conseguiu gravar, o rascunho volta aqui para salvar.
 const guardadas=proOk&&pr.value.onboarding_respostas?._ferramentas_pendentes?D().itensValidos(pr.value.onboarding_respostas.ferramentas):{};
 const ferrOk=fr.status==='fulfilled',ferr=Object.assign(guardadas,ferrOk?D().itensValidos(fr.value.itens):{}),ferrMud={};
 if(ferrOk){const ja=D().itensValidos(fr.value.itens);for(const k of Object.keys(guardadas))if(!(k in ja))ferrMud[k]=ferr[k];}
 host.scrollTop=0;
 const shell=n('div',null,'tp-shell'),menu=n('div',null,'tp-menu'),form=n('form',null,'tp-form');
 const title=n('h1','Meu perfil');
 // Duas abas: Perfil (leitura, quem você é) e Ajustes (busca, documentos, conta e segurança). Nunca se misturam.
 const seg=n('div',null,'tt-seg tp-abas'),abas={},paineis={perfil:n('div',null,'tp-perfil'),ajustes:n('div',null,'tp-ajustes')};let vit=null;
 const back=n('button','Perfil','tp-back'),heading=n('h2'),panel=n('div',null,'tp-editor');
 const top=n('div',null,'tp-top'),footer=n('div',null,'tp-footer');
 const account=n('div',null,'tp-services'),grupos=n('div',null,'tp-grupos'),proList=n('div');
 const icons={
  user:'M5 21v-2a7 7 0 0 1 14 0v2 M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
  search:'M20 20l-5-5 M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0',
  pin:'M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0 M15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  cash:'M3 5h18v14H3z M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0 M6 12h.1M18 12h.1',
  cv:'M6 2h8l5 5v15H6z M14 2v6h5M9 12h7M9 16h5',
  chat:'M20 16a3 3 0 0 1-3 3H9l-5 3V6a3 3 0 0 1 3-3h10a3 3 0 0 1 3 3z M8 9h8M8 13h5',
  settings:'M3 7h4m4 0h10M3 17h10m4 0h4M7 5h4v4H7zM13 15h4v4h-4z',
  vault:'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3M12 14v3',
  plan:'M3 5h18v14H3zM3 10h18M6 15h4', next:'M9 5l7 7-7 7',abre:'M5 9l7 7 7-7',tool:'M14 6a4 4 0 0 1 5-3l-3 3 2 2 3-3a4 4 0 0 1-5 5L8 18a2 2 0 0 1-3-3l8-8z',back:'M14 5l-7 7 7 7',
  activity:'M2 12h5l3-8 4 16 3-8h5', radar:'M12 12l6-6 M21 12a9 9 0 1 1-9-9 M16 12a4 4 0 1 1-4-4', edit:'M4 16L17 3l4 4L8 20l-5 1zM14 6l4 4',
  case:'M3 8h18v12H3z M8 8V5h8v3 M3 13h18', grad:'M2 9l10-5 10 5-10 5z M6 11v5c3 2 9 2 12 0v-5', badge:'M12 2l3 3h4v4l3 3-3 3v4h-4l-3 3-3-3H5v-4l-3-3 3-3V5h4z M9 12l2 2 4-4',
  globe:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0 M3 12h18 M12 3c3 3 3 15 0 18 M12 3c-3 3-3 15 0 18', upload:'M12 15V4 M7 9l5-5 5 5 M4 15v5h16v-5', eye:'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  levels:'M4 20V14 M10 20V9 M16 20V4', redo:'M4 12a8 8 0 1 0 2.5-5.8 M4 4v5h5'
 };
 function icon(key){
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg'),path=document.createElementNS(svg.namespaceURI,'path');
  svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');path.setAttribute('d',icons[key]||icons.next);svg.append(path);return svg;
 }
 const pages=[],subs={},fields={},groups={};
 let current=null,dirty=false,dispose=null;
 function scrollHome(){host.scrollTop=0;if(!document.body.classList.contains('mobile-product'))window.scrollTo(0,0);}
 let abrirNovo=false;
 function open(page,op={}){
  const antes=current;dispose?.();dispose=null;account.replaceChildren();
  current=page;abrirNovo=!!op.novo;menu.hidden=!!page;panel.hidden=!page;form.hidden=!page?.section;
  account.hidden=!page||!!page.section;
  for(const entry of pages)if(entry.section)entry.section.hidden=entry!==page;
  if(page){
   heading.textContent=page.title;
   if(page.service){
    const close=page.service(account);
    dispose=typeof close==='function'?close:null;
   }
   if(!op.novo||!account.contains(document.activeElement))back.focus({preventScroll:true});
  }else updateMenu();
  abrirNovo=false;scrollHome();
  if(!page&&antes?.pro)vit.mostrar(antes.chave);
 }
 // Cada grupo abre e fecha; no celular só um fica aberto por vez, para o Perfil caber na tela. No computador ficam todos à vista.
 const gavetas=[];
 function groupTitle(text,nota){
  const g=n('div',null,'tp-grupo'),cab=n('button',null,'tp-gaveta'),tx=n('span',null,'tp-gaveta-txt'),list=n('div',null,'tp-list'),gid='tpg-'+gavetas.length;
  tx.append(n('strong',text),n('small',nota));cab.type='button';cab.append(tx,icon('abre'));list.id=gid;cab.setAttribute('aria-controls',gid);
  const abrir=v=>{g.classList.toggle('aberto',v);cab.setAttribute('aria-expanded',String(v));};
  cab.onclick=()=>{const v=!g.classList.contains('aberto');for(const f of gavetas)f(false);abrir(v);};
  gavetas.push(abrir);abrir(false);g.append(cab,list);grupos.append(g);return list;
 }
 function row(root,key,label,desc,action){
  const btn=n('button',null,'tp-row'),box=n('span',null,'tp-icon'),copy=n('span',null,'tp-copy'),sub=n('small',desc);
  btn.type='button';btn.onclick=action;box.append(icon(key));copy.append(n('strong',label),sub);btn.append(box,copy,icon('next'));root.append(btn);return {btn,sub};
 }
 back.type='button';
 function aba(k,foco){for(const x of ['perfil','ajustes']){const v=x===k;paineis[x].hidden=!v;abas[x].setAttribute('aria-selected',String(v));abas[x].tabIndex=v?0:-1;}if(foco)abas[k].focus({preventScroll:true});}
 seg.setAttribute('role','tablist');seg.setAttribute('aria-label','Partes do perfil');
 for(const [k,t] of [['perfil','Perfil'],['ajustes','Busca e conta']]){const b=n('button',t,'te-tab');b.type='button';b.id='tp-aba-'+k;b.setAttribute('role','tab');b.setAttribute('aria-controls','tp-painel-'+k);b.onclick=()=>aba(k);b.onkeydown=e=>{if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();aba(k==='perfil'?'ajustes':'perfil',true);}};paineis[k].id='tp-painel-'+k;paineis[k].setAttribute('role','tabpanel');paineis[k].setAttribute('aria-labelledby',b.id);abas[k]=b;seg.append(b);}
 paineis.ajustes.append(grupos);menu.append(title,seg,paineis.perfil,paineis.ajustes);aba('perfil');
 if(proOk&&!pr.value.onboarding_concluido_em&&!p&&window.TalentOnboarding){
  const c=n('button',null,'tp-continuar'),tx=n('span');c.type='button';tx.append(n('strong',pr.value.onboarding_passo?'Continuar a configuração':'Configurar em 2 minutos'),n('small','Uma pergunta por vez, com o seu currículo ou sem ele'));c.append(tx,icon('next'));
  c.onclick=()=>window.TalentOnboarding.abrir(session,api,{piloto:pilot,aoTerminar:()=>{if(id===generation)mount(host,session,api,login,agents,pilot);},aoFechar:()=>{}});
  paineis.perfil.append(c);
 }
 const preferences=groupTitle('Minha busca','O que você procura agora');
 const documents=groupTitle('Documentos e respostas','Currículos em PDF e respostas prontas');
 back.prepend(icon('back'));back.onclick=()=>{const last=current;open(null);if(!last?.pro)last?.button?.focus({preventScroll:true});};
 top.append(back,heading);panel.append(top,form,account);panel.hidden=true;
 shell.append(menu,panel,footer);host.replaceChildren(shell);
 home=()=>{open(null);aba('perfil');scrollHome();};
 const atalhos={};irParaPagina=k=>{const x=atalhos[k];if(!x)return;aba('ajustes');open(x);};
 changed=()=>dirty||proDirty||ferrDirty()||!!window.TalentSaber?.sujo();
 const beforeUnload=e=>{if(dirty||proDirty||ferrDirty()){e.preventDefault();e.returnValue='';}};
 window.addEventListener('beforeunload',beforeUnload);
 cleanup=()=>{window.removeEventListener('beforeunload',beforeUnload);dispose?.();host.replaceChildren();};
 function section(title,desc,list,key,sub){
  const s=n('section',null,'card'),entry={title,section:s};
  if(desc)s.append(n('p',desc,'faint small'));
  s.hidden=true;form.append(s);pages.push(entry);
  const r=row(list,key,title,'',()=>open(entry));entry.button=r.btn;subs[sub]=r.sub;
  return s;
 }
 function service(list,key,title,desc,fn,sub){
  const page={title,service:fn};pages.push(page);
  const r=row(list,key,title,desc,()=>open(page));page.button=r.btn;if(sub)subs[sub]=r.sub;return page;
 }
 function input(s,k,label,type='text',max=300){const wrap=n('label',null,'tp-label'),v=n(type==='textarea'?'textarea':'input',null,'campo');if(type!=='textarea')v.type=type;v.maxLength=max;v.value=p?.[k]??'';wrap.append(n('span',label),v);s.append(wrap);fields[k]=v;return v}
 function select(s,k,label,options,def){const wrap=n('label',null,'tp-label tp-select'),v=n('select',null,'campo');for(const [key,text] of options){const o=n('option',text);o.value=key;v.append(o);}v.value=p?.[k]??def;wrap.append(n('span',label),v);s.append(wrap);fields[k]=v;return v}
 function group(s,k,label,opts){if(label)s.append(n('h3',label));const row=n('div',null,'tp-chips');row.dataset.grupo=k;const selected=new Set(p?.[k]??[]);groups[k]=selected;for(const x of opts){const b=n('button',x,'chip');b.type='button';b.setAttribute('aria-pressed',String(selected.has(x)));b.onclick=()=>{selected.has(x)?selected.delete(x):selected.add(x);b.setAttribute('aria-pressed',String(selected.has(x)))};row.append(b);}s.append(row)}

 // ---------------- Meu perfil profissional ----------------
 const ferrDirty=()=>Object.keys(ferrMud).length>0;
 function marcarPro(soFerr){if(soFerr!==true)proDirty=true;footer.hidden=false;save.hidden=false;descarta.hidden=dirty;msg.textContent='';msg.className='small';updateMenu();}
 const ORIGEM={linkedin:'do LinkedIn',curriculo:'do currículo'};
 function campo(box,k,label,op={}){
  const wrap=n('label',null,'tp-label'),cab=n('span',null,'pf-cab'),v=n(op.area?'textarea':op.opcoes?'select':'input',null,'campo');
  cab.append(n('span',label));const selo=n('small',ORIGEM[draft.origem[k]]||'','pf-origem');selo.hidden=!ORIGEM[draft.origem[k]];cab.append(selo);
  if(op.opcoes){for(const [val,txt] of op.opcoes){const o=n('option',txt);o.value=val;v.append(o);}wrap.classList.add('tp-select');}
  else{if(!op.area)v.type=op.type||'text';v.maxLength=op.max||160;if(op.placeholder)v.placeholder=op.placeholder;if(op.inputmode)v.inputMode=op.inputmode;if(op.autocomplete)v.autocomplete=op.autocomplete;}
  v.value=draft[k]??'';
  v.addEventListener('input',()=>{draft[k]=op.opcoes&&v.value===''?null:v.value;draft.origem[k]='voce';selo.hidden=true;marcarPro();});
  v.addEventListener('change',()=>{draft[k]=op.opcoes&&v.value===''?null:v.value;draft.origem[k]='voce';selo.hidden=true;marcarPro();});
  wrap.append(cab,v);if(op.nota)wrap.append(n('small',op.nota,'faint pf-nota'));box.append(wrap);return v;
 }
 function chipsEditor(lista,onChange,placeholder,rotulo){
  const box=n('div',null,'tp-terms'),chips=n('div',null,'tp-chips'),tin=n('input',null,'campo'),add=n('button','Adicionar','btn');
  tin.type='text';tin.maxLength=60;tin.placeholder=placeholder;tin.setAttribute('aria-label',rotulo);tin.enterKeyHint='done';add.type='button';
  const pinta=()=>{chips.replaceChildren();for(const t of lista){const c=n('button',null,'chip tp-term');c.type='button';c.setAttribute('aria-label','Remover '+t);c.append(n('span',t),n('b','×'));c.onclick=()=>{lista.splice(lista.indexOf(t),1);pinta();onChange();};chips.append(c);}if(!lista.length)chips.append(n('span','Nada ainda.','faint small'));};
  const somar=()=>{const novos=normalizarTermos(tin.value).filter(x=>!lista.some(y=>y.toLocaleLowerCase('pt-BR')===x.toLocaleLowerCase('pt-BR')));tin.value='';if(!novos.length)return;lista.push(...novos);pinta();onChange();};
  tin.onkeydown=e=>{if(e.key==='Enter'||e.key===','){e.preventDefault();somar();}};add.onclick=somar;tin.onblur=()=>{if(tin.value.trim())somar();};
  const linha=n('div',null,'tp-terms-row');linha.append(tin,add);box.append(linha,chips);pinta();return box;
 }
 function editorLista(box,cfg){
  const wrap=n('div',null,'pf-lista');box.append(wrap);
  const ordenar=()=>{if(cfg.ordem)draft[cfg.k].sort(cfg.ordem);};
  function lista(){
   wrap.replaceChildren();const itens=draft[cfg.k];
   if(!itens.length)wrap.append(n('p',cfg.vazio,'faint small pf-vazio'));
   itens.forEach((it,i)=>{
    const item=n('div',null,'pf-item'),txt=n('div',null,'pf-item-txt');txt.append(n('strong',cfg.titulo(it)));
    const sub=cfg.sub(it);if(sub)txt.append(n('small',sub));const extra=cfg.extra?.(it);if(extra)txt.append(extra);
    const acoes=n('div',null,'pf-item-acoes'),ed=n('button','Editar','btn peq');ed.type='button';
    ed.setAttribute('aria-label','Editar '+cfg.titulo(it));
    ed.onclick=()=>editar(i);
    acoes.append(ed);item.append(txt,acoes);wrap.append(item);
   });
   const add=n('button','＋ '+cfg.rotuloAdd,'btn lime pf-add');add.type='button';add.onclick=()=>editar(-1);wrap.append(add);
  }
  function editar(i){
   const novo=i<0,it=novo?cfg.novo():copia(draft[cfg.k][i]);wrap.replaceChildren();
   const f=n('div',null,'pf-form'),aviso=n('p','','small erro');aviso.setAttribute('role','status');f.append(n('h3',novo?cfg.rotuloAdd:'Editar'));
   const deps=[];
   for(const c of cfg.campos){
    if(c.tipo==='check'){const lab=n('label',null,'linha-ck'),ck=n('input');ck.type='checkbox';ck.checked=!!it[c.k];ck.onchange=()=>{it[c.k]=ck.checked;deps.forEach(d=>d());};lab.append(ck,n('span',c.rotulo));f.append(lab);continue;}
    if(c.tipo==='chips'){f.append(n('h4',c.rotulo,'pf-h4'));f.append(chipsEditor(it[c.k],()=>{},c.placeholder||'',c.rotulo));continue;}
    const wrap=n('label',null,'tp-label'+(c.opcoes?' tp-select':'')),v=n(c.tipo==='area'?'textarea':c.opcoes?'select':'input',null,'campo');
    if(c.opcoes){for(const [val,txt] of c.opcoes){const o=n('option',txt);o.value=val;v.append(o);}}
    else if(c.tipo!=='area'){v.type=c.tipo==='mes'?'month':'text';if(c.tipo==='ano'){v.inputMode='numeric';v.maxLength=4;v.pattern='[0-9]{4}';v.placeholder='AAAA';}else v.maxLength=c.max||160;if(c.tipo==='mes')v.placeholder='AAAA-MM';if(c.placeholder)v.placeholder=c.placeholder;}
    else v.maxLength=c.max||2000;
    v.value=it[c.k]??'';v.oninput=v.onchange=()=>{it[c.k]=v.value;};
    if(c.desligaSe){deps.push(()=>{v.disabled=!!it[c.desligaSe];v.closest('.tp-label').hidden=v.disabled;if(v.disabled){v.value='';it[c.k]='';}});}
    wrap.append(n('span',c.rotulo),v);f.append(wrap);
   }
   deps.forEach(d=>d());
   const acoes=n('div',null,'pf-form-acoes'),ok=n('button','Salvar','btn lime'),cancel=n('button','Cancelar','btn fantasma');ok.type=cancel.type='button';
   ok.onclick=()=>{const erro=cfg.validar?.(it);if(erro){aviso.textContent=erro;return;}if(novo)draft[cfg.k].push(it);else draft[cfg.k][i]=it;ordenar();draft.origem[cfg.k]='voce';marcarPro();lista();salvar();};
   cancel.onclick=lista;acoes.append(ok,cancel);f.append(aviso,acoes);
   if(!novo){const rm=n('button','Remover do perfil','pf-remover');rm.type='button';rm.onclick=()=>{if(!confirm('Remover “'+cfg.titulo(it)+'” do seu perfil?'))return;draft[cfg.k].splice(i,1);draft.origem[cfg.k]='voce';marcarPro();lista();salvar();};f.append(rm);}wrap.append(f);f.querySelector('input,textarea,select')?.focus({preventScroll:true});
  }
  if(abrirNovo)editar(-1);else lista();
 }
 const mes=v=>/^\d{4}(-\d{2})?$/.test(String(v||''));
 const proIndisponivel=box=>{box.append(n('p','Experiência, certificações, idiomas e a importação do LinkedIn chegam assim que a atualização do sistema terminar.','faint small pf-aviso'));};
 // Seções do perfil: abrem pelo lápis da vitrine, só com os campos delas, e voltam para a leitura ao salvar.
 const secoes={};function secaoPro(chave,titulo,fn){const page=service(proList,'user',titulo,'',fn);page.pro=true;page.chave=chave;secoes[chave]=page;return page;}
 let sobre;
 if(proOk){
  sobre=secaoPro('topo','Apresentação',box=>{
   const c=n('section',null,'card');box.append(c);
   campo(c,'nome_exibicao','Nome',{max:160,autocomplete:'name'});
   campo(c,'titulo','Título profissional',{max:220,placeholder:'Ex.: Assistente administrativo'});
   const duas=n('div',null,'pf-duas');c.append(duas);campo(duas,'cargo_atual','Cargo atual',{max:160});campo(duas,'empresa_atual','Empresa atual',{max:160});
   const loc=n('div',null,'pf-duas pf-local');c.append(loc);campo(loc,'cidade','Cidade',{max:120,autocomplete:'address-level2'});campo(loc,'uf','UF',{opcoes:[['','—'],...D().UFS.map(u=>[u,u])]});
   campo(c,'senioridade','Seu nível hoje',{opcoes:[['','Escolha'],...D().NIVEIS.map(x=>[x,x])]});
   campo(c,'area_principal','Área principal',{opcoes:[['','Escolha'],...D().AREAS.map(x=>[x,x])]});
   const l=n('details',null,'card pf-det');l.append(n('summary','Links'));if(draft.linkedin_url||draft.github_url||draft.site_url)l.open=true;box.append(l);
   for(const [k,t] of [['linkedin_url','LinkedIn'],['github_url','GitHub'],['site_url','Site ou portfólio']])campo(l,k,t,{type:'url',max:300,placeholder:'https://',inputmode:'url'});
  });
  secaoPro('sobre','Sobre',box=>{const c=n('section',null,'card pf-sobre');box.append(c);campo(c,'resumo','Conte quem você é, em primeira pessoa',{area:true,max:3000,placeholder:'O que você faz, os resultados que já entregou e o que procura.'});});
  secaoPro('experiencias','Experiência',box=>editorLista(box,{k:'experiencias',rotuloAdd:'Adicionar experiência',vazio:'Nenhuma experiência ainda. Importe do currículo ou adicione.',
   novo:()=>({empresa:'',cargo:'',inicio:'',fim:'',atual:false,local:'',descricao:'',tecnologias:[]}),
   titulo:e=>e.cargo||'Cargo',sub:e=>[e.empresa,D().periodoTexto(e)].filter(Boolean).join(' · '),
   ordem:(a,b)=>(b.atual-a.atual)||String(b.inicio).localeCompare(String(a.inicio)),
   validar:e=>!e.cargo.trim()?'Informe o cargo.':!e.empresa.trim()?'Informe a empresa.':e.inicio&&!mes(e.inicio)?'Início no formato AAAA-MM.':e.fim&&!mes(e.fim)?'Fim no formato AAAA-MM.':e.fim&&e.inicio&&e.fim<e.inicio?'O fim precisa ser depois do início.':'',
   campos:[{k:'cargo',rotulo:'Cargo'},{k:'empresa',rotulo:'Empresa'},{k:'inicio',rotulo:'Início',tipo:'mes'},{k:'atual',rotulo:'Trabalho aqui atualmente',tipo:'check'},{k:'fim',rotulo:'Fim',tipo:'mes',desligaSe:'atual'},{k:'local',rotulo:'Local',max:120},{k:'descricao',rotulo:'O que você fazia',tipo:'area'},{k:'tecnologias',rotulo:'Tecnologias',tipo:'chips',placeholder:'Ex.: Excel, SAP'}]}));
  secaoPro('formacao','Formação',box=>editorLista(box,{k:'formacao',rotuloAdd:'Adicionar formação',vazio:'Nenhuma formação ainda.',
   novo:()=>({instituicao:'',curso:'',inicio:'',fim:''}),titulo:f=>f.curso||f.instituicao||'Formação',sub:f=>[f.curso?f.instituicao:'',[f.inicio,f.fim].filter(Boolean).join(' – ')].filter(Boolean).join(' · '),
   ordem:(a,b)=>String(b.fim||b.inicio).localeCompare(String(a.fim||a.inicio)),validar:f=>!f.curso.trim()&&!f.instituicao.trim()?'Informe o curso ou a instituição.':(f.inicio&&!/^\d{4}$/.test(f.inicio))||(f.fim&&!/^\d{4}$/.test(f.fim))?'Use o ano com 4 dígitos.':'',
   campos:[{k:'curso',rotulo:'Curso'},{k:'instituicao',rotulo:'Instituição'},{k:'inicio',rotulo:'Ano de início',tipo:'ano'},{k:'fim',rotulo:'Ano de conclusão',tipo:'ano'}]}));
  secaoPro('certificacoes','Licenças e certificados',box=>editorLista(box,{k:'certificacoes',rotuloAdd:'Adicionar certificação',vazio:'Nenhuma certificação ainda.',
   novo:()=>({nome:'',emissor:'',obtida_em:'',valida_ate:'',codigo:''}),titulo:c=>c.nome||'Certificação',sub:c=>[c.emissor,c.obtida_em?'emitida em '+D().dataCurta(c.obtida_em):''].filter(Boolean).join(' · '),
   extra:c=>{const st=D().situacaoCert(c);return n('span',st==='valida'?'Válida até '+D().dataCurta(c.valida_ate):st==='vencida'?'Vencida em '+D().dataCurta(c.valida_ate):'Validade não informada','vt-selo '+st);},
   validar:c=>!c.nome.trim()?'Informe o nome da certificação.':(c.obtida_em&&!mes(c.obtida_em))||(c.valida_ate&&!mes(c.valida_ate))?'Datas no formato AAAA-MM.':'',
   campos:[{k:'nome',rotulo:'Nome'},{k:'emissor',rotulo:'Emissor',max:120},{k:'obtida_em',rotulo:'Emitida em',tipo:'mes'},{k:'valida_ate',rotulo:'Válida até (se tiver)',tipo:'mes'},{k:'codigo',rotulo:'Código da credencial',max:80}]}));
  secaoPro('competencias','Competências e ferramentas',box=>{
   const c=n('section',null,'card');c.append(n('h3','Competências'),n('p','O que você sabe fazer.','faint small'));c.append(chipsEditor(draft.competencias,()=>{draft.origem.competencias='voce';marcarPro();},'Ex.: Atendimento, Excel','Adicionar competência'));box.append(c);
   if(!ferrOk)return;
   const f=n('section',null,'card');f.append(n('h3','Ferramentas e experiências'),n('p',pilot?'Toque e diga o seu nível. Fica guardado para você consultar na hora da inscrição. No perfil aparecem só as que você usa.':'Toque e diga o seu nível. O robô usa em todas as inscrições e não pergunta de novo. No perfil aparecem só as que você usa.','faint small'));box.append(f);
   const areas=[draft.area_principal,...groups.areas].filter(Boolean).slice(0,2);
   UI().ferramentas(f,{itens:ferr,fichas:D().sugerirFerramentas(draft,areas,ferr),aoMudar:(k,v)=>{ferrMud[k]=v;marcarPro(true);}});
  });
  secaoPro('idiomas','Idiomas',box=>editorLista(box,{k:'idiomas',rotuloAdd:'Adicionar idioma',vazio:'Nenhum idioma ainda.',novo:()=>({idioma:'',nivel:''}),titulo:x=>x.idioma||'Idioma',sub:x=>x.nivel,
    validar:x=>!x.idioma.trim()?'Informe o idioma.':'',campos:[{k:'idioma',rotulo:'Idioma',max:40},{k:'nivel',rotulo:'Nível',opcoes:[['','Escolha'],...D().NIVEIS_IDIOMA.map(x=>[x,x])]}]}));
  secaoPro('importar','Importar currículo ou LinkedIn',box=>{
   const c=n('section',null,'card');box.append(c);
   UI().importador(c,{rotuloUsar:'Usar e salvar',usar:(achado,usar)=>{const m=D().mesclar(draft,achado,usar);Object.assign(draft,m);marcarPro();salvar();}});
  });
 }else{
  const s=section('Dados profissionais',null,proList,'user','sobre');
  input(s,'nome','Nome','text',160).required=true;input(s,'resumo','Resumo profissional','textarea',3000);input(s,'formacao','Formação','textarea',2000);input(s,'certificacoes','Certificações','textarea',3000);input(s,'competencias','Competências','textarea',4000);
  sobre=pages[pages.length-1];sobre.pro=true;sobre.chave='topo';secoes.topo=sobre;proIndisponivel(s);
 }
 // ---------------- Vitrine (leitura) ----------------
 function pretensaoTexto(){const m=p?.salario_modo;if(!m)return '';if(m==='inteligente')return 'Cálculo inteligente';return ['clt','pj'].filter(r=>p[r+'_min']!=null).map(r=>r.toUpperCase()+' '+reais(p[r+'_min'])+(m==='faixa'&&p[r+'_max']!=null?' a '+reais(p[r+'_max']):'')).join(' · ');}
 const lerPerfil=()=>({perfil:proOk?draft:proDeRevisao(Object.assign({},p,{nome:fields.nome?.value||p?.nome,resumo:fields.resumo?.value||p?.resumo})),modalidades:p?.modalidades||[],ferramentas:ferr,privado:[['E-mail da conta',session.email||''],['Pretensão',pretensaoTexto()]]});
 // O PDF nasce aqui, no aparelho. Leva o e-mail da conta para contato; pretensão e telefone nunca entram.
 function arquivoCv(){const v=lerPerfil(),bytes=window.TalentCvPdf.gerar(v.perfil,{D:D(),email:session.email||'',modalidades:v.modalidades,ferramentas:UI().usadas(ferr).map(x=>x[0])});return new File([bytes],window.TalentCvPdf.nomeArquivo(v.perfil),{type:'application/pdf'});}
 const recado=n('p','','small tp-recado');recado.setAttribute('role','status');
 function baixarCv(){try{const f=arquivoCv(),url=URL.createObjectURL(f),a=n('a');a.href=url;a.download=f.name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);recado.textContent='Currículo gerado em PDF'+(session.email?', com o seu e-mail para contato.':'.');}catch(_){recado.textContent='Não foi possível gerar o PDF. Tente de novo.';}}
 async function compartilharCv(){let f;try{f=arquivoCv();}catch(_){recado.textContent='Não foi possível gerar o PDF. Tente de novo.';return;}
  if(!navigator.canShare?.({files:[f]})){baixarCv();return;}
  try{await navigator.share({files:[f],title:'Currículo'});recado.textContent='';}catch(e){if(e?.name!=='AbortError')baixarCv();}}
 vit=UI().vitrine({ler:lerPerfil,semLista:!proOk,editar:(k,novo)=>open(secoes[k],{novo}),importar:proOk?()=>open(secoes.importar):null,baixar:baixarCv,compartilhar:compartilharCv});
 paineis.perfil.append(vit.el,recado);
 if(proOk){const b=n('button',null,'tp-importar');b.type='button';b.dataset.editar='importar';b.append(icon('upload'),n('span','Importar currículo ou LinkedIn'));b.onclick=()=>open(secoes.importar);paineis.perfil.append(b);}

 // ---------------- Minha busca ----------------
 let s=section('Vagas de interesse','Escolha pelo menos uma opção em cada grupo.',preferences,'search','vagas');group(s,'areas','Áreas',['Infraestrutura','Cloud','Segurança','DevOps','Redes','Suporte','Gestão de TI','Desenvolvimento','Dados','Inteligência Artificial','Avaliação de IA e Busca','Recursos Humanos','Administração','Finanças','Comercial','Marketing','Logística','Engenharia','Educação','Saúde','Outras']);group(s,'regimes','Contratação',['CLT','PJ','Temporário','Cooperado']);group(s,'modalidades','Modalidade',['Presencial','Híbrido','Remoto']);
 s=section('Níveis de vaga','Os níveis das vagas que você aceita. Pode incluir níveis abaixo do seu por estratégia; isso não muda o seu perfil.',preferences,'levels','niveis');group(s,'niveis',null,['Júnior','Pleno','Sênior','Especialista','Coordenação','Supervisão','Arquitetura','Gerência']);
 s=section('Localização e distância','Raio em linha reta para vagas presenciais e híbridas. Remoto não tem limite de distância.',preferences,'pin','local');
 select(s,'escopo','Região',[['rj_metropolitano','Rio de Janeiro e região metropolitana'],['brasil','Brasil'],['personalizado','Personalizado']],p?'rj_metropolitano':'brasil');input(s,'localidades','Localidades de interesse','textarea',1000);const origem=input(s,'origem_distancia','Bairro ou cidade de referência','text',160);const geo=window.TalentGeo.attach(origem,p);
 const enable=n('input');enable.type='checkbox';enable.checked=p?.raio_km!=null;const lab=n('label',null,'linha-ck');lab.append(enable,n('span','Limitar por distância'));s.append(lab);
 const slider=n('input');slider.type='range';slider.min=5;slider.max=200;slider.step=5;slider.value=p?.raio_km??50;slider.setAttribute('aria-label','Raio de distância em quilômetros');const meter=n('strong');const update=()=>{slider.disabled=!enable.checked;meter.textContent=enable.checked?slider.value+' km':'Sem limite de raio'};slider.oninput=update;enable.onchange=update;s.append(meter,slider);update();input(s,'jornada','Jornada, disponibilidade e deslocamento','textarea',1000);
 s=section('Pretensão salarial','O cálculo inteligente considera o cargo e o mercado. Para definir valores, selecione CLT ou PJ em Vagas de interesse.',preferences,'cash','salario');select(s,'salario_modo','Política salarial',[['inteligente','Cálculo inteligente'],['fixa','Pretensão fixa'],['faixa','Faixa por regime']],'inteligente');for(const [k,l] of [['clt_min','CLT — valor mínimo/fixo (R$ mês)'],['clt_max','CLT — máximo (R$ mês)'],['pj_min','PJ — valor mínimo/fixo (R$ mês)'],['pj_max','PJ — máximo (R$ mês)']]){const v=input(s,k,l,'number');v.min='0.01';v.step='0.01';v.inputMode='decimal';}
 s=section('Regras de candidatura',null,preferences,'settings','regras');input(s,'prioridades','Prioridades','textarea',2000);input(s,'exclusoes','Restrições','textarea',2000);
 // [frente D] Busca e inscrição: modo, portais e termos próprios.
 s=pilot?section('Onde procurar','Escolha em quais portais procurar e quais cargos incluir. A inscrição você faz no site da vaga.',preferences,'radar','busca'):section('Busca e inscrição','Escolha como o robô trabalha, onde ele procura e o que mais ele deve buscar.',preferences,'radar','busca');
 const auto={checked:!pilot&&p?.candidaturas_automaticas===true};
 if(!pilot)s.append(n('h3','Como se inscrever'));
 const modes=n('div',null,'tp-modes');modes.setAttribute('role','radiogroup');modes.setAttribute('aria-label','Modo de inscrição');
 const modeBtns=[];
 for(const [val,label,desc] of [[true,'Inscrição automática','O robô se inscreve sozinho nas vagas que combinam com você e registra tudo no portal. Você só responde perguntas novas.'],[false,'Eu escolho no Match','O analista separa as vagas boas e você decide no Match: direita libera a inscrição, esquerda descarta.']]){
  const b=n('button',null,'tp-mode');b.type='button';b.setAttribute('role','radio');b.append(n('strong',label),n('span',desc));
  b.onclick=()=>{if(b.disabled||auto.checked===val)return;auto.checked=val;paintModes();b.dispatchEvent(new Event('change',{bubbles:true}));};
  modeBtns.push([b,val]);modes.append(b);
 }
 function paintModes(){for(const [b,val] of modeBtns){b.setAttribute('aria-checked',String(auto.checked===val));b.tabIndex=auto.checked===val?0:-1;}}
 paintModes();if(!pilot)s.append(modes,n('p','Trocar de modo vale para as próximas vagas. Inscrições já enviadas continuam valendo.','faint small'));
 s.append(n('h3','Portais'));
 const portais=portaisIniciais(p?.portais,catalogo);
 const plist=n('div',null,'tp-portais');
 if(!catalogo.length)plist.append(n('p','Não foi possível carregar a lista de portais agora. A busca continua em todos os portais ativos.','faint small'));
 const breve=n('div',null,'tp-portais'),funciona=c=>c.busca!==false||c.inscricao===true,ligados=()=>catalogo.filter(c=>funciona(c)&&(!buscaOk||portais.has(c.codigo))).length;
 for(const c of catalogo){
  const b=n('button',null,'tp-portal');b.type='button';b.disabled=!buscaOk;
  const nome=n('span',null,'tp-portal-nome');nome.append(n('strong',c.nome||c.codigo));
  const tag=pilot&&funciona(c)?null:c.inscricao===true?n('small','Automática','tp-pill ok'):c.busca===true?n('small','Só busca','tp-pill'):(c.inscricao===false||c.busca===false)?n('small','Em breve','tp-pill'):null;
  if(tag)nome.append(tag);b.append(n('span','','tp-check'),nome);
  const paint=()=>b.setAttribute('aria-pressed',String(portais.has(c.codigo)));
  b.onclick=()=>{if(portais.has(c.codigo)){if(funciona(c)&&ligados()===1){plistMsg.textContent='Deixe pelo menos um portal marcado.';return;}portais.delete(c.codigo);}else portais.add(c.codigo);plistMsg.textContent='';paint();b.dispatchEvent(new Event('change',{bubbles:true}));};
  paint();(funciona(c)?plist:breve).append(b);
 }
 const plistMsg=n('p','','small erro');plistMsg.setAttribute('role','status');
 if(breve.children.length){const d=n('details',null,'pf-breve');d.append(n('summary','Em breve ('+breve.children.length+')'),breve);plist._breve=d;}
 s.append(plist,...(plist._breve?[plist._breve]:[]),plistMsg,n('p',buscaOk?(pilot?'O Talent procura só nos portais marcados.':'Em “Só busca”, o robô encontra a vaga e a inscrição fica com você.'):'A escolha de portais fica disponível assim que a atualização do sistema terminar. Hoje a busca usa todos os portais ativos.','faint small'));
 s.append(n('h3','Cargos e palavras-chave próprios'));
 const termos=normalizarTermos(p?.termos_personalizados||[]);
 const tbox=n('div',null,'tp-terms'),tlist=n('div',null,'tp-chips'),tin=n('input',null,'campo');
 tin.type='text';tin.maxLength=60;tin.placeholder=buscaOk?'Ex.: Auxiliar administrativo':'Disponível após a atualização do sistema';tin.disabled=!buscaOk;tin.setAttribute('aria-label','Adicionar cargo ou palavra-chave');tin.enterKeyHint='done';
 const tadd=n('button','Adicionar','btn');tadd.type='button';tadd.disabled=!buscaOk;
 function paintTerms(){tlist.replaceChildren();for(const t of termos){const c=n('button',null,'chip tp-term');c.type='button';c.setAttribute('aria-label','Remover '+t);c.append(n('span',t),n('b','×'));c.onclick=()=>{termos.splice(termos.indexOf(t),1);paintTerms();tlist.dispatchEvent(new Event('change',{bubbles:true}));};tlist.append(c);}if(!termos.length)tlist.append(n('span','Nenhum termo próprio. A busca usa as áreas e os níveis da sua busca.','faint small'));}
 function addTerms(){const novos=normalizarTermos([...termos,...normalizarTermos(tin.value)]);if(novos.length===termos.length){tin.value='';return;}termos.splice(0,termos.length,...novos);tin.value='';paintTerms();tlist.dispatchEvent(new Event('change',{bubbles:true}));}
 tin.onkeydown=e=>{if(e.key==='Enter'||e.key===','){e.preventDefault();addTerms();}};tadd.onclick=addTerms;tin.onblur=()=>{if(tin.value.trim())addTerms();};
 const trow=n('div',null,'tp-terms-row');trow.append(tin,tadd);tbox.append(trow,tlist);paintTerms();
 s.append(tbox,n('p','Use para cargos que não estão nas áreas acima. O Talent procura esses termos em todos os portais marcados.','faint small'));

 // ---------------- Documentos e respostas ----------------
 s=section('Currículos',null,documents,'cv','cvs');input(s,'cv_principal','Currículo principal em uso');if(p?.cv_ia||(p?.areas||[]).includes('Avaliação de IA e Busca'))input(s,'cv_ia','Currículo para vagas de avaliação de IA');window.TalentCV.mount(s,session);
 s=section('Respostas frequentes',null,documents,'chat','respostas');for(const [k,l] of [['resposta_empresa','Já trabalhou na empresa?'],['resposta_indicacao','Foi indicado por alguém?']])select(s,k,l,[['perguntar','Verificar / perguntar'],['nao_salvo_contrario','Não, salvo fato contrário']],'perguntar');if(p?.mba_concluido!=null){const mba=select(s,'mba_concluido','MBA concluído',[['','Não informado'],['true','Sim'],['false','Não']],'');mba.value=String(p.mba_concluido);}

 if(!pilot&&window.TalentSaber)atalhos.saber=service(documents,'activity','O que o robô sabe de você','Responda uma vez, corrija ou apague',box=>window.TalentSaber.mount(box,session,api,login));

 // ---------------- Conta e segurança ----------------
 const access=groupTitle('Conta e segurança','Cofre, assinatura e acesso');
 service(access,'vault','Cofre de acessos','Protegido por código',box=>window.TalentAccount.mount(box,session,api,pilot));
 service(access,'plan','Minha assinatura','Plano e situação da conta',box=>window.TalentAccount.billing(box,session,api,pilot));
 if(!pilot&&window.TalentAparelho)row(access,'device','Acesso neste aparelho','Manter conectado e '+(window.TalentUnlock?.nomeBiometria()||'biometria'),()=>window.TalentAparelho.ajustes());
 if(proOk&&p&&window.TalentOnboarding)row(...(pilot?[access,'redo','Refazer configuração inicial','Responder de novo as perguntas do começo']:[preferences,'redo','Rever configuração inicial','O que você já respondeu vem marcado']),()=>{
  if((dirty||proDirty||ferrDirty())&&!confirm('Você tem alterações não salvas. Continuar mesmo assim?'))return;
  window.TalentOnboarding.abrir(session,api,{refazer:true,piloto:pilot,aoTerminar:()=>{if(id===generation)mount(host,session,api,login,agents,pilot);}});
 });
 if(!pilot){
  const mobile=document.body.classList.contains('mobile-product');
  row(access,'activity',mobile?'Minhas candidaturas':'Minha atividade',mobile?'Ver vagas e envios':'Acompanhar o trabalho dos agentes',agents);
 }
 const logout=document.getElementById('sair');
 if(logout&&!pilot){
   const exit=n('button','Sair da conta','btn tp-logout');
   exit.type='button';exit.onclick=()=>logout.click();paineis.ajustes.append(exit);
 }
 const save=n('button','Salvar alterações','btn lime grande'),descarta=n('button','Descartar','btn tp-descarta'),msg=n('p','','small');
 let ferrBase=Object.assign({},ferr);for(const k of Object.keys(ferrMud))delete ferrBase[k];
 descarta.type='button';descarta.hidden=true;
 // Só para o que muda o perfil; os campos da busca continuam no formulário.
 descarta.onclick=()=>{if(busy)return;Object.assign(draft,copia(pro));proDirty=false;for(const k of Object.keys(ferrMud))delete ferrMud[k];for(const k of Object.keys(ferr))delete ferr[k];Object.assign(ferr,ferrBase);descarta.hidden=footer.hidden=true;msg.textContent='';open(null);};
 save.type='button';msg.setAttribute('role','status');footer.append(msg,save,descarta);footer.hidden=true;
 function updateMenu(){
  const val=k=>fields[k]?.value.trim()||'';
  const label=k=>fields[k].selectedOptions[0]?.textContent||'';
  const areas=[...groups.areas];
  if(!current)vit.atualizar();
  const set=(k,t)=>{if(subs[k])subs[k].textContent=t;};
  set('vagas',areas.length?areas.slice(0,2).join(' · ')+(areas.length>2?' +'+(areas.length-2):''):'Áreas, contratação e modalidade');
  set('niveis',[...groups.niveis].join(' · ')||'Níveis das vagas que você aceita');
  set('local',enable.checked?val('origem_distancia')+' · '+slider.value+' km':label('escopo'));
  set('salario',label('salario_modo'));
  set('cvs',val('cv_principal')||'Gerenciar arquivos PDF');
  set('respostas','Indicações, experiência e formação');
  set('regras','Preferências e restrições');
  set('busca',(pilot?'Match':auto.checked?'Automática':'Escolho no Match')+(catalogo.length?' · '+ligados()+(ligados()===1?' portal':' portais'):''));
 }
 updateMenu();
 if(destino){const k=destino;destino='';irParaPagina(k);}
 const mark=e=>{
   if(e?.target?.type==='file')return;
   dirty=true;descarta.hidden=true;save.hidden=false;footer.hidden=false;msg.textContent='';msg.className='small';updateMenu();
 };
 form.addEventListener('input',mark);form.addEventListener('change',mark);
 form.addEventListener('click',e=>{if(e.target.closest('.chip,.tg-option'))mark();});
 form.noValidate=true;
 save.onclick=()=>salvar();
 function invalid(element,text){
  const target=pages.find(x=>x.section?.contains(element));
  if(target&&current!==target)open(target);
  footer.hidden=false;msg.className='small erro';msg.textContent=text;
  element.focus({preventScroll:true});element.scrollIntoView({block:'center'});
 }
 function invalidPro(text,k){if(current!==sobre)open(sobre);footer.hidden=false;msg.className='small erro';msg.textContent=text;const el=[...account.querySelectorAll('label')].find(l=>l.querySelector('.campo')&&l.textContent.startsWith(k));el?.querySelector('.campo')?.focus({preventScroll:true});}
 function salaryFields(){
  const mode=fields.salario_modo.value;
  for(const k of ['clt_min','clt_max','pj_min','pj_max']){
   const v=fields[k],reg=k.startsWith('clt')?'CLT':'PJ';
   const show=groups.regimes.has(reg)&&mode!=='inteligente'&&(mode==='faixa'||k.endsWith('_min'));
   v.disabled=!show;v.required=show;v.closest('label').hidden=!show;
   v.closest('label').firstChild.textContent=reg+' · '+(mode==='fixa'?'Valor':k.endsWith('_min')?'Mínimo':'Máximo')+' mensal (R$)';
  }
 }
 fields.salario_modo.onchange=salaryFields;
 form.addEventListener('click',e=>{if(e.target.closest('.chip'))salaryFields();});
 salaryFields();
 form.onsubmit=e=>{e.preventDefault();salvar();};
 // Identidade copiada para a busca (colunas lidas pelos agentes).
 function identidade(){
  if(!proOk)return {nome:fields.nome.value.trim(),resumo:fields.resumo.value.trim(),formacao:fields.formacao.value.trim(),certificacoes:fields.certificacoes.value.trim(),competencias:fields.competencias.value.trim()};
  const t=D().identidadeTexto(draft);if(!t.nome)t.nome=String(p?.nome||'').slice(0,160);return t;
 }
 let pending=null,busy=false;
 async function gravarRevisao(payload){
  const json=JSON.stringify(payload);if(!pending||pending.json!==json)pending={json,revisao:crypto.randomUUID()};payload.revisao=pending.revisao;
  let a;try{a=await request('POST',path,payload,{Prefer:'return=representation'});}catch(e){a=await request('GET',path+'?select=revisao,criado_em&revisao=eq.'+payload.revisao);if(!a?.length)throw e;}
  if(!a?.some(x=>x.revisao===payload.revisao))throw Error();pending=null;
  p=Object.assign({},p||{},payload);
 }
 async function salvar(){
  if(tin.value.trim())addTerms();if(busy||(!dirty&&!proDirty&&!ferrDirty()))return false;
  if(proOk&&proDirty){
   if(!draft.nome_exibicao.trim()){invalidPro('Diga como quer ser chamado.','Nome');return false;}
   for(const [k,t] of [['linkedin_url','LinkedIn'],['github_url','GitHub'],['site_url','Site']])if(draft[k]&&!/^https:\/\/\S{3,}$/i.test(draft[k].trim())){invalidPro('O endereço do '+t+' precisa começar com https://',t);return false;}
  }
  let payload=null;
  if(dirty){
   if(!proOk&&!fields.nome.value.trim()){invalid(fields.nome,'Informe seu nome.');return false;}
   for(const [,inp] of Object.entries(fields)){if(!inp.checkValidity()){invalid(inp,inp.validationMessage);return false;}}
   if(fields.escopo.value==='personalizado'&&!fields.localidades.value.trim()){invalid(fields.localidades,'Indique pelo menos uma localidade.');return false;}
   for(const reg of ['clt','pj']){const min=fields[reg+'_min'],max=fields[reg+'_max'];if(!max.disabled&&max.valueAsNumber<min.valueAsNumber){invalid(max,'O máximo precisa ser igual ou maior que o mínimo.');return false;}}
   payload={};for(const [k,v] of Object.entries(fields))payload[k]=v.value.trim();for(const [k,v] of Object.entries(groups))payload[k]=[...v];for(const k of ['clt_min','clt_max','pj_min','pj_max'])payload[k]=fields[k].disabled||payload[k]===''?null:Number(payload[k]);payload.mba_concluido=!payload.mba_concluido?null:payload.mba_concluido==='true';payload.candidaturas_automaticas=!pilot&&auto.checked;if(buscaOk){payload.portais=catalogo.length?portaisPayload(portais,catalogo):(Array.isArray(p?.portais)?p.portais:null);payload.termos_personalizados=normalizarTermos(termos);}payload.raio_km=enable.checked?Number(slider.value):null;
   const ordem=['areas','regimes','modalidades','niveis'],missing=ordem.find(k=>!groups[k].size);
   if(missing){invalid(form.querySelector('[data-grupo="'+missing+'"] button'),'Selecione pelo menos uma opção neste grupo.');return false;}
   const point=geo.get();if(enable.checked&&!point){invalid(origem,'Escolha uma das localizações sugeridas para limitar a distância.');return false;}payload.origem_lat=point?.lat??null;payload.origem_lon=point?.lon??null;payload.origem_geo_fonte=point?'photon_osm':null;payload.origem_geo_id=point?.id??null;
   if(payload.salario_modo==='inteligente')for(const k of ['clt_min','clt_max','pj_min','pj_max'])payload[k]=null;
   if(payload.salario_modo==='fixa'){payload.clt_max=null;payload.pj_max=null;}
   Object.assign(payload,identidade());
   if(!payload.nome){invalidPro('Diga como quer ser chamado.','Nome');return false;}
  }
  busy=true;save.disabled=descarta.disabled=true;form.inert=account.inert=true;back.disabled=true;msg.className='small';msg.textContent='Salvando…';
  try{
   if(proOk&&proDirty){
    const corpo=Object.assign({user_id:session.user_id},D().perfilParaGravar(draft));
    await request('POST',PRO+'?on_conflict=user_id',corpo,{Prefer:'resolution=merge-duplicates,return=minimal'});
    if(id!==generation)return false;
    pro=copia(draft);proDirty=false;
    // Só o perfil mudou: nova revisão da busca igual à última, com a identidade atualizada (os agentes leem a revisão).
    if(!payload&&p){const idt=identidade();if(REV_COLS.some(k=>k in idt&&idt[k]!==(p[k]??''))){const copiaRev={};for(const k of REV_COLS)if(k in p)copiaRev[k]=p[k];if(buscaOk){if('portais' in p)copiaRev.portais=p.portais;if('termos_personalizados' in p)copiaRev.termos_personalizados=p.termos_personalizados;}Object.assign(copiaRev,idt);await gravarRevisao(copiaRev);}}
   }
   if(payload){await gravarRevisao(payload);dirty=false;}
   if(ferrDirty()){const m=Object.assign({},ferrMud);await UI().salvarFerramentas(request,m);for(const k of Object.keys(m))if(ferrMud[k]===m[k])delete ferrMud[k];ferrBase=Object.assign({},ferr);}
   if(id!==generation)return false;
   updateMenu();if(current&&(!current.service||current.pro))open(null);save.hidden=descarta.hidden=true;msg.className='small';msg.textContent='Perfil salvo';
   setTimeout(()=>{if(!dirty&&!proDirty&&!ferrDirty()){footer.hidden=true;msg.textContent='';}},2800);
   return true;
  }catch(e){msg.className='small erro';msg.textContent='Não foi possível salvar. Suas alterações continuam aqui. Tente de novo.';return false;}
  finally{busy=false;form.inert=account.inert=false;save.disabled=descarta.disabled=false;back.disabled=false;}
 }
}
/** Abre uma página do Perfil a partir de outra tela. */
function irPara(k){if(irParaPagina){irParaPagina(k);return;}destino=k;location.hash='#perfil';}
return {mount,clear,irPara,canLeave,sujo:()=>!!changed?.(),home:()=>home?.(),normalizarTermos,portaisPayload,portaisIniciais,proDeLinha};
})();
