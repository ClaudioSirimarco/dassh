/* Perfil Talent — preferências versionadas e privadas */
window.TalentProfile=(()=>{
const path='/rest/v1/talent_perfil_revisoes', n=(t,v,c)=>{const e=document.createElement(t);if(v!=null)e.textContent=v;if(c)e.className=c;return e};
let generation=0,cleanup=null,home=null,changed=null;
// [frente D] Busca e inscrição: funções puras (testadas em Node).
function normalizarTermos(lista){const out=[],seen=new Set();for(const raw of (Array.isArray(lista)?lista:String(lista??'').split(/[,;\n]/))){const t=String(raw??'').replace(/\s+/g,' ').trim().slice(0,60);const k=t.toLocaleLowerCase('pt-BR');if(t&&!seen.has(k)){seen.add(k);out.push(t);}if(out.length>=30)break;}return out;}
// Nulo = todos os portais ativos (inclui portais novos automaticamente).
function portaisPayload(marcados,catalogo){const ativos=(catalogo||[]).map(c=>c.codigo);const sel=ativos.filter(c=>marcados.has(c));return sel.length===ativos.length?null:sel;}
function portaisIniciais(salvo,catalogo){const ativos=(catalogo||[]).map(c=>c.codigo);return new Set(Array.isArray(salvo)?ativos.filter(c=>salvo.includes(c)):ativos);}
function garantirCss(){if(typeof document==='undefined'||document.querySelector('link[href*="escolha.css"]'))return;const l=document.createElement('link');l.rel='stylesheet';l.href='escolha.css?v=1';document.head.append(l);}
function canLeave(){return !changed?.()||confirm('Sair sem salvar as alterações do perfil?');}
function clear(){generation++;cleanup?.();cleanup=home=changed=null;}
async function mount(host,session,api,login,agents,pilot=false){
 clear();const id=generation;host.replaceChildren(n('h1','Seu perfil'),n('p','Carregando configurações…','faint'));
 if(!session||Date.now()>=session.expira){const b=n('button','Entrar com conta DASSH','btn lime');b.onclick=login;host.replaceChildren(n('h1','Seu perfil'),n('p','Entre com a conta para editar seu perfil.','faint'),b);return;}
 const request=(method,url,body,extra)=>api(method,url,body,session.access_token,extra);garantirCss();
 // Catálogo de portais e suporte às colunas novas (frente A2) em paralelo; sem elas, a seção só informa.
 const extra=Promise.allSettled([request('GET','/rest/v1/talent_portais_catalogo?select=*&order=nome.asc'),request('GET',path+'?select=portais,termos_personalizados&limit=0')]);
 let p,catalogo=[],buscaOk=false;try{const a=await request('GET',path+'?select=*&order=criado_em.desc,revisao.desc&limit=1');if(!Array.isArray(a))throw Error();p=a[0];const [c,probe]=await extra;if(c.status==='fulfilled'&&Array.isArray(c.value))catalogo=c.value.filter(x=>x&&x.codigo&&x.ativo!==false);buscaOk=probe.status==='fulfilled'&&Array.isArray(probe.value);}catch(e){if(id===generation)host.replaceChildren(n('h1','Seu perfil'),n('p','Não foi possível carregar. Volte e tente novamente.','erro'));return;}
 if(id!==generation)return;
 host.scrollTop=0;
 const shell=n('div',null,'tp-shell'),menu=n('div',null,'tp-menu'),form=n('form',null,'tp-form');
 const title=n('h1','Meu perfil'),intro=n('div',null,'tp-intro'),avatar=n('span','','tp-avatar');
 const who=n('div'),name=n('strong'),subtitle=n('span'),identity=n('button',null,'tp-identity');
 const back=n('button','Perfil','tp-back'),heading=n('h2'),panel=n('div',null,'tp-editor');
 const top=n('div',null,'tp-top'),footer=n('div',null,'tp-footer');
 const account=n('div',null,'tp-services');
 const icons={
  user:'M5 21v-2a7 7 0 0 1 14 0v2 M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
  search:'M20 20l-5-5 M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0',
  pin:'M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0 M15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  cash:'M3 5h18v14H3z M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0 M6 12h.1M18 12h.1',
  cv:'M6 2h8l5 5v15H6z M14 2v6h5M9 12h7M9 16h5',
  chat:'M20 16a3 3 0 0 1-3 3H9l-5 3V6a3 3 0 0 1 3-3h10a3 3 0 0 1 3 3z M8 9h8M8 13h5',
  settings:'M3 7h4m4 0h10M3 17h10m4 0h4M7 5h4v4H7zM13 15h4v4h-4z',
  vault:'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3M12 14v3',
  plan:'M3 5h18v14H3zM3 10h18M6 15h4', next:'M9 5l7 7-7 7',back:'M14 5l-7 7 7 7',
  activity:'M2 12h5l3-8 4 16 3-8h5', radar:'M12 12l6-6 M21 12a9 9 0 1 1-9-9 M16 12a4 4 0 1 1-4-4', edit:'M4 16L17 3l4 4L8 20l-5 1zM14 6l4 4'
 };
 function icon(key){
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg'),path=document.createElementNS(svg.namespaceURI,'path');
  svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');path.setAttribute('d',icons[key]);svg.append(path);return svg;
 }
 const pages=[],rows=[],fields={},groups={};
 let current=null,dirty=false,dispose=null;
 function scrollHome(){host.scrollTop=0;if(!document.body.classList.contains('mobile-product'))window.scrollTo(0,0);}
 function open(page){
  dispose?.();dispose=null;account.replaceChildren();
  current=page;menu.hidden=!!page;panel.hidden=!page;form.hidden=!page?.section;
  account.hidden=!page||!!page.section;
  for(const entry of pages)entry.section.hidden=entry!==page;
  if(page){
   heading.textContent=page.title;
   if(!dirty)footer.hidden=true;
   if(page.service){
    const close=page.service(account);
    dispose=typeof close==='function'?close:null;
   }
   back.focus({preventScroll:true});
  }
  scrollHome();
 }
 function groupTitle(text){
  menu.append(n('h2',text,'tp-caption'));const list=n('div',null,'tp-list');menu.append(list);return list;
 }
 function row(root,key,label,desc,action){
  const btn=n('button',null,'tp-row'),box=n('span',null,'tp-icon'),copy=n('span',null,'tp-copy'),sub=n('small',desc);
  btn.type='button';btn.onclick=action;box.append(icon(key));copy.append(n('strong',label),sub);btn.append(box,copy,icon('next'));root.append(btn);rows.push(sub);return btn;
 }
 identity.type=back.type='button';who.append(name,subtitle);identity.append(avatar,who,icon('edit'));identity.onclick=()=>open(pages[0]);
 intro.append(identity);menu.append(title,intro);
 const preferences=groupTitle('Minha busca'),documents=groupTitle('Documentos e respostas');
 back.prepend(icon('back'));back.onclick=()=>{const last=current;open(null);last?.button?.focus({preventScroll:true});};
 top.append(back,heading);panel.append(top,form,account);panel.hidden=true;
 shell.append(menu,panel,footer);host.replaceChildren(shell);
 home=()=>open(null);
 changed=()=>dirty;
 const beforeUnload=e=>{if(dirty){e.preventDefault();e.returnValue='';}};
 window.addEventListener('beforeunload',beforeUnload);
 cleanup=()=>{window.removeEventListener('beforeunload',beforeUnload);dispose?.();host.replaceChildren();};
 const keys=['user','search','pin','cash','cv','chat','settings','radar'];
 function section(title,desc){
  const s=n('section',null,'card'),idx=pages.length,entry={title,section:s};
  if(desc)s.append(n('p',desc,'faint small'));
  s.hidden=true;form.append(s);pages.push(entry);
  if(idx===0)entry.button=identity;
  else entry.button=row(idx<4||idx>=6?preferences:documents,keys[idx]||'search',title,'',()=>open(entry));
  return s;
 }
 function input(s,k,label,type='text',max=300){const wrap=n('label',null,'tp-label'),v=n(type==='textarea'?'textarea':'input',null,'campo');if(type!=='textarea')v.type=type;v.maxLength=max;v.value=p?.[k]??'';wrap.append(n('span',label),v);s.append(wrap);fields[k]=v;return v}
 function select(s,k,label,options,def){const wrap=n('label',null,'tp-label tp-select'),v=n('select',null,'campo');for(const [key,text] of options){const o=n('option',text);o.value=key;v.append(o);}v.value=p?.[k]??def;wrap.append(n('span',label),v);s.append(wrap);fields[k]=v;return v}
 function group(s,k,label,opts){s.append(n('h3',label));const row=n('div',null,'tp-chips');const selected=new Set(p?.[k]??[]);groups[k]=selected;for(const x of opts){const b=n('button',x,'chip');b.type='button';b.setAttribute('aria-pressed',String(selected.has(x)));b.onclick=()=>{selected.has(x)?selected.delete(x):selected.add(x);b.setAttribute('aria-pressed',String(selected.has(x)))};row.append(b);}s.append(row)}
 let s=section('Perfil profissional','Apresente sua experiência e suas principais habilidades.');
 input(s,'nome','Nome','text',160).required=true;input(s,'resumo','Resumo profissional','textarea',3000);input(s,'formacao','Formação','textarea',2000);input(s,'certificacoes','Certificações','textarea',3000);input(s,'competencias','Competências','textarea',4000);
 s=section('Vagas de interesse','Escolha pelo menos uma opção em cada grupo.');group(s,'areas','Áreas',['Infraestrutura','Cloud','Segurança','DevOps','Redes','Suporte','Gestão de TI','Desenvolvimento','Dados','Inteligência Artificial','Avaliação de IA e Busca','Recursos Humanos','Administração','Finanças','Comercial','Marketing','Logística','Engenharia','Educação','Saúde','Outras']);group(s,'niveis','Senioridade',['Júnior','Pleno','Sênior','Especialista','Coordenação','Supervisão','Arquitetura','Gerência']);group(s,'regimes','Contratação',['CLT','PJ','Temporário','Cooperado']);group(s,'modalidades','Modalidade',['Presencial','Híbrido','Remoto']);
 s=section('Localização e distância','Raio em linha reta para vagas presenciais e híbridas. Remoto não tem limite de distância.');
 select(s,'escopo','Região',[['rj_metropolitano','Rio de Janeiro e região metropolitana'],['brasil','Brasil'],['personalizado','Personalizado']],'rj_metropolitano');input(s,'localidades','Localidades de interesse','textarea',1000);const origem=input(s,'origem_distancia','Bairro ou cidade de referência','text',160);const geo=window.TalentGeo.attach(origem,p);
 const enable=n('input');enable.type='checkbox';enable.checked=p?.raio_km!=null;const lab=n('label',null,'linha-ck');lab.append(enable,n('span','Limitar por distância'));s.append(lab);
 const slider=n('input');slider.type='range';slider.min=5;slider.max=200;slider.step=5;slider.value=p?.raio_km??50;slider.setAttribute('aria-label','Raio de distância em quilômetros');const meter=n('strong');const update=()=>{slider.disabled=!enable.checked;meter.textContent=enable.checked?slider.value+' km':'Sem limite de raio'};slider.oninput=update;enable.onchange=update;s.append(meter,slider);update();input(s,'jornada','Jornada, disponibilidade e deslocamento','textarea',1000);
 s=section('Pretensão salarial','O cálculo inteligente considera o cargo e o mercado. Para definir valores, selecione CLT ou PJ em Vagas de interesse.');select(s,'salario_modo','Política salarial',[['inteligente','Cálculo inteligente'],['fixa','Pretensão fixa'],['faixa','Faixa por regime']],'inteligente');for(const [k,l] of [['clt_min','CLT — valor mínimo/fixo (R$ mês)'],['clt_max','CLT — máximo (R$ mês)'],['pj_min','PJ — valor mínimo/fixo (R$ mês)'],['pj_max','PJ — máximo (R$ mês)']]){const v=input(s,k,l,'number');v.min='0.01';v.step='0.01'}
 s=section('Currículos');input(s,'cv_principal','Currículo principal em uso');input(s,'cv_ia','Currículo para vagas de avaliação de IA');window.TalentCV.mount(s,session);s=section('Respostas frequentes');for(const [k,l] of [['resposta_empresa','Já trabalhou na empresa?'],['resposta_indicacao','Foi indicado por alguém?']])select(s,k,l,[['perguntar','Verificar / perguntar'],['nao_salvo_contrario','Não, salvo fato contrário']],'perguntar');const mba=select(s,'mba_concluido','MBA concluído',[['','Não informado'],['true','Sim'],['false','Não']],'');mba.value=p?.mba_concluido==null?'':String(p.mba_concluido);
 s=section('Regras de candidatura');input(s,'prioridades','Prioridades','textarea',2000);input(s,'exclusoes','Restrições','textarea',2000);
 // [frente D] Busca e inscrição: modo, portais e termos próprios.
 s=section('Busca e inscrição','Escolha como o robô trabalha, onde ele procura e o que mais ele deve buscar.');
 const auto={checked:!pilot&&p?.candidaturas_automaticas===true};
 s.append(n('h3','Como se inscrever'));
 const modes=n('div',null,'tp-modes');modes.setAttribute('role','radiogroup');modes.setAttribute('aria-label','Modo de inscrição');
 const modeBtns=[];
 for(const [val,label,desc] of [[true,'Inscrição automática','O robô se inscreve sozinho nas vagas que combinam com você e registra tudo no portal. Você só responde perguntas novas.'],[false,'Eu escolho no Match','O analista separa as vagas boas e você decide no Match: direita libera a inscrição, esquerda descarta.']]){
  const b=n('button',null,'tp-mode');b.type='button';b.setAttribute('role','radio');b.append(n('strong',label),n('span',desc));
  if(val&&pilot){b.disabled=true;b.lastChild.textContent='Indisponível no acesso antecipado: você consulta as vagas e se candidata direto no portal.';}
  b.onclick=()=>{if(b.disabled||auto.checked===val)return;auto.checked=val;paintModes();b.dispatchEvent(new Event('change',{bubbles:true}));};
  modeBtns.push([b,val]);modes.append(b);
 }
 function paintModes(){for(const [b,val] of modeBtns){b.setAttribute('aria-checked',String(auto.checked===val));b.tabIndex=auto.checked===val?0:-1;}}
 paintModes();s.append(modes,n('p','Trocar de modo vale para as próximas vagas. Inscrições já enviadas continuam valendo.','faint small'));
 s.append(n('h3','Portais'));
 const portais=portaisIniciais(p?.portais,catalogo);
 const plist=n('div',null,'tp-portais');
 if(!catalogo.length)plist.append(n('p','Não foi possível carregar a lista de portais agora. A busca continua em todos os portais ativos.','faint small'));
 for(const c of catalogo){
  const b=n('button',null,'tp-portal');b.type='button';b.disabled=!buscaOk;
  const nome=n('span',null,'tp-portal-nome');nome.append(n('strong',c.nome||c.codigo));
  const tag=c.inscricao===true?n('small','Automática','tp-pill ok'):c.busca===true?n('small','Só busca','tp-pill'):(c.inscricao===false||c.busca===false)?n('small','Em breve','tp-pill'):null;
  if(tag)nome.append(tag);b.append(n('span','','tp-check'),nome);
  const paint=()=>b.setAttribute('aria-pressed',String(portais.has(c.codigo)));
  b.onclick=()=>{if(portais.has(c.codigo)){if(portais.size===1){plistMsg.textContent='Deixe pelo menos um portal marcado.';return;}portais.delete(c.codigo);}else portais.add(c.codigo);plistMsg.textContent='';paint();b.dispatchEvent(new Event('change',{bubbles:true}));};
  paint();plist.append(b);
 }
 const plistMsg=n('p','','small erro');plistMsg.setAttribute('role','status');
 s.append(plist,plistMsg,n('p',buscaOk?'“Automática”: o robô se inscreve sozinho nesse site. “Só busca”: o robô encontra a vaga, mas a inscrição nesse site ainda é com você. “Em breve”: o robô ainda não procura nesse site; sua escolha fica guardada para quando ele procurar. Portais novos entram marcados quando todos estão marcados.':'A escolha de portais fica disponível assim que a atualização do banco terminar. Hoje a busca usa todos os portais ativos.','faint small'));
 s.append(n('h3','Cargos e palavras-chave próprios'));
 const termos=normalizarTermos(p?.termos_personalizados||[]);
 const tbox=n('div',null,'tp-terms'),tlist=n('div',null,'tp-chips'),tin=n('input',null,'campo');
 tin.type='text';tin.maxLength=60;tin.placeholder=buscaOk?'Ex.: Analista de Cloud, AWS, SRE':'Disponível após a atualização do banco';tin.disabled=!buscaOk;tin.setAttribute('aria-label','Adicionar cargo ou palavra-chave');tin.enterKeyHint='done';
 const tadd=n('button','Adicionar','btn');tadd.type='button';tadd.disabled=!buscaOk;
 function paintTerms(){tlist.replaceChildren();for(const t of termos){const c=n('button',null,'chip tp-term');c.type='button';c.setAttribute('aria-label','Remover '+t);c.append(n('span',t),n('b','×'));c.onclick=()=>{termos.splice(termos.indexOf(t),1);paintTerms();tlist.dispatchEvent(new Event('change',{bubbles:true}));};tlist.append(c);}if(!termos.length)tlist.append(n('span','Nenhum termo próprio. O robô usa as áreas e a senioridade do seu perfil.','faint small'));}
 function addTerms(){const novos=normalizarTermos([...termos,...normalizarTermos(tin.value)]);if(novos.length===termos.length){tin.value='';return;}termos.splice(0,termos.length,...novos);tin.value='';paintTerms();tlist.dispatchEvent(new Event('change',{bubbles:true}));}
 tin.onkeydown=e=>{if(e.key==='Enter'||e.key===','){e.preventDefault();addTerms();}};tadd.onclick=addTerms;tin.onblur=()=>{if(tin.value.trim())addTerms();};
 const trow=n('div',null,'tp-terms-row');trow.append(tin,tadd);tbox.append(trow,tlist);paintTerms();
 s.append(tbox,n('p','Use para cargos que não estão nas áreas acima. O radar procura esses termos em todos os portais marcados.','faint small'));
 const access=groupTitle('Conta e segurança');
 function service(key,title,desc,fn){
  const page={title,service:fn};
  page.button=row(access,key,title,desc,()=>open(page));
 }
 service('vault','Cofre de acessos','Protegido por código',box=>window.TalentAccount.mount(box,session,api,pilot));
 service('plan','Minha assinatura','Plano e situação da conta',box=>window.TalentAccount.billing(box,session,api,pilot));
 if(!pilot&&window.TalentAparelho)row(access,'device','Acesso neste aparelho','Manter conectado e '+(window.TalentUnlock?.nomeBiometria()||'biometria'),()=>window.TalentAparelho.ajustes());
 if(!pilot){
  const mobile=document.body.classList.contains('mobile-product');
  row(access,'activity',mobile?'Minhas candidaturas':'Minha atividade',mobile?'Ver vagas e envios':'Acompanhar o trabalho dos agentes',agents);
 }
 const logout=document.getElementById('sair');
 if(logout&&!pilot){
   const exit=n('button','Sair da conta','btn tp-logout');
   exit.type='button';exit.onclick=()=>logout.click();menu.append(exit);
 }
 const save=n('button','Salvar alterações','btn lime grande'),msg=n('p','','small');
 save.type='button';msg.setAttribute('role','status');footer.append(msg,save);footer.hidden=true;
 function updateMenu(){
  const val=k=>fields[k].value.trim();
  const label=k=>fields[k].selectedOptions[0]?.textContent||'';
  const areas=[...groups.areas];
  name.textContent=val('nome')||'Complete seu perfil';
  subtitle.textContent=[...groups.niveis].join(' · ')||'Editar dados profissionais';
  avatar.textContent=val('nome').split(/\s+/).slice(0,2).map(x=>x[0]).join('').toUpperCase();
  if(!avatar.textContent)avatar.append(icon('user'));
  rows[0].textContent=areas.length?areas.slice(0,2).join(' · ')+(areas.length>2?' +'+(areas.length-2):''):'Áreas, nível e tipo de trabalho';
  rows[1].textContent=enable.checked?val('origem_distancia')+' · '+slider.value+' km':label('escopo');
  rows[2].textContent=label('salario_modo');
  rows[3].textContent=val('cv_principal')||'Gerenciar arquivos PDF';
  rows[4].textContent='Indicações, experiência e formação';
  rows[5].textContent='Preferências e restrições';
  rows[6].textContent=(auto.checked?'Automática':'Escolho no Match')+(catalogo.length?' · '+(buscaOk?portais.size:catalogo.length)+' portais':'');
 }
 updateMenu();
 const mark=e=>{
   if(e?.target?.type==='file')return;
   dirty=true;save.hidden=false;footer.hidden=false;msg.textContent='';msg.className='small';updateMenu();
 };
 form.addEventListener('input',mark);form.addEventListener('change',mark);
 form.addEventListener('click',e=>{if(e.target.closest('.chip,.tg-option'))mark();});
 form.noValidate=true;
 save.onclick=()=>form.requestSubmit();
 function invalid(element,text){
  const target=pages.find(x=>x.section.contains(element));
  if(target&&current!==target)open(target);
  footer.hidden=false;msg.className='small erro';msg.textContent=text;
  element.focus({preventScroll:true});element.scrollIntoView({block:'center'});
 }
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
 let pending=null;
 form.onsubmit=async e=>{e.preventDefault();if(tin.value.trim())addTerms();if(save.disabled||!dirty)return;
 if(!fields.nome.value.trim())return invalid(fields.nome,'Informe seu nome.');
 for(const [key,input] of Object.entries(fields)){
   if(!input.checkValidity())return invalid(input,input.validationMessage);
 }
 if(fields.escopo.value==='personalizado'&&!fields.localidades.value.trim())return invalid(fields.localidades,'Indique pelo menos uma localidade.');
 for(const reg of ['clt','pj']){
   const min=fields[reg+'_min'],max=fields[reg+'_max'];
   if(!max.disabled&&max.valueAsNumber<min.valueAsNumber)return invalid(max,'O máximo precisa ser igual ou maior que o mínimo.');
 }
 const payload={};for(const [k,v] of Object.entries(fields))payload[k]=v.value.trim();for(const [k,v] of Object.entries(groups))payload[k]=[...v];for(const k of ['clt_min','clt_max','pj_min','pj_max'])payload[k]=fields[k].disabled||payload[k]===''?null:Number(payload[k]);payload.mba_concluido=payload.mba_concluido===''?null:payload.mba_concluido==='true';payload.candidaturas_automaticas=!pilot&&auto.checked;if(buscaOk){payload.portais=catalogo.length?portaisPayload(portais,catalogo):(Array.isArray(p?.portais)?p.portais:null);payload.termos_personalizados=normalizarTermos(termos);}payload.raio_km=enable.checked?Number(slider.value):null;
 const missing=Object.values(groups).findIndex(x=>!x.size);
 if(missing>=0)return invalid(form.querySelectorAll('.tp-chips')[missing].querySelector('button'),'Selecione pelo menos uma opção neste grupo.');
 const point=geo.get();if(enable.checked&&!point){return invalid(origem,'Escolha uma das localizações sugeridas para limitar a distância.');}payload.origem_lat=point?.lat??null;payload.origem_lon=point?.lon??null;payload.origem_geo_fonte=point?'photon_osm':null;payload.origem_geo_id=point?.id??null;
 if(payload.salario_modo==='inteligente')for(const k of ['clt_min','clt_max','pj_min','pj_max'])payload[k]=null;
 if(payload.salario_modo==='fixa'){payload.clt_max=null;payload.pj_max=null;}
 const json=JSON.stringify(payload);if(!pending||pending.json!==json)pending={json,revisao:crypto.randomUUID()};payload.revisao=pending.revisao;save.disabled=true;form.inert=true;back.disabled=true;msg.textContent='Salvando…';
 try{let a;try{a=await request('POST',path,payload,{Prefer:'return=representation'});}catch(e){a=await request('GET',path+'?select=revisao,criado_em&revisao=eq.'+payload.revisao);if(!a?.length)throw e;}if(!a?.some(x=>x.revisao===payload.revisao))throw Error();pending=null;
 if(id!==generation)return;
 dirty=false;updateMenu();open(null);save.hidden=true;msg.className='small';msg.textContent='Perfil salvo';
 setTimeout(()=>{if(!dirty){footer.hidden=true;msg.textContent='';}},2800);
 }catch(e){msg.textContent='Não foi possível salvar. Suas alterações continuam aqui. Tente de novo.';}
 finally{form.inert=false;save.disabled=false;back.disabled=false;}
 };
}
return {mount,clear,canLeave,home:()=>home?.(),normalizarTermos,portaisPayload,portaisIniciais};
})();
