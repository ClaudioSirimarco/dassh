/* Talent para o titular (conta com robô) no celular: rodapé, Início, Minhas vagas e Radar.
   Mesmo desenho da conta de convidado (peças de pilot.js e classes pv-*), com o que só o titular tem:
   Fazer, fila do robô, envios de hoje e números. Quem se inscreve é o robô, então nada aqui diz que a pessoa se inscreve,
   e com o robô pausado nada promete envio. As telas nascem uma vez; depois só muda o que mudou. */
window.TalentTitular=(()=>{
 'use strict';
 const UI=window.TalentPilot.ui,RPC='/rest/v1/rpc/',POR_PAGINA=8,POR_RADAR=12,VELHO=60000;
 const n=(tag,t,cls)=>{const x=document.createElement(tag);if(t!=null)x.textContent=t;if(cls)x.className=cls;return x;};
 const btn=(t,cls,fn)=>{const b=n('button',t,cls);b.type='button';b.onclick=fn;return b;};
 const por=(el,t)=>{t=String(t);if(el.textContent!==t)el.textContent=t;};
 const plural=(q,um,varios)=>q+' '+(q===1?um:varios);

 /* ---------- funções puras (testadas em Node) ---------- */
 const QUADROS=[
  ['enviadas','Inscrições enviadas','Nenhuma inscrição ainda','Quando o robô concluir uma inscrição, ela aparece aqui com a data e a ficha.'],
  ['fila','Na fila do robô','Fila vazia','As vagas aprovadas pelo analista e as que você marcar com “Quero” ficam aqui.'],
  ['abertas','Em aberto','Nada em aberto','Vagas começadas e ainda sem inscrição aparecem aqui, com o próximo passo.'],
  ['descartadas','Descartadas','Nenhuma descartada','As vagas descartadas ficam guardadas aqui, com o motivo.']];
 const FILTRO={enviadas:'enviadas',abertas:'em_aberto',descartadas:'descartadas'};
 /** pausado: true | false | null (não deu para saber). Só diz que o robô envia quando ele está ligado. */
 function textosRobo(pausado){
  if(pausado===true)return {selo:'Robô pausado',inicio:'Nada é enviado enquanto o robô estiver pausado. As vagas aprovadas esperam na fila.',vagas:'O robô está pausado: a fila espera e nada é enviado até ele voltar.',
   fila:'Aprovada. Espera o robô voltar da pausa.',quero:'está na fila. O robô está pausado e nada é enviado até ele voltar.',match:'Guardada na fila. O robô está pausado e nada é enviado até ele voltar.',repescada:'Repescada: volta para a fila se ainda estiver aberta. O robô está pausado.'};
  if(pausado===false)return {selo:'Robô ligado',inicio:'O robô se inscreve nas vagas aprovadas. Quando falta uma resposta sua, a vaga aparece em Fazer.',vagas:'Quem se inscreve é o robô. Aqui você acompanha cada vaga.',
   fila:'Aprovada e na fila do robô.',quero:'foi para a fila do robô.',match:'Foi para a fila do robô.',repescada:'Repescada: volta para a fila do robô se ainda estiver aberta.'};
  return {selo:'',inicio:'As vagas aprovadas ficam na fila do robô. O que depende de você aparece em Fazer.',vagas:'Acompanhe aqui cada vaga que o Talent registrou.',
   fila:'Aprovada e na fila do robô.',quero:'está na fila do robô.',match:'Guardada na fila do robô.',repescada:'Repescada: volta para a fila do robô se ainda estiver aberta.'};
 }
 /** O próximo passo mais útil no Início: [texto do botão, destino]. */
 function proximoPasso(esperando,match){
  if(esperando>0)return ['Responder '+plural(esperando,'vaga','vagas'),'fazer'];
  return match>0?['Escolher vagas no Match','match']:['Ver minhas vagas','cands'];
 }
 /** Situação de um anúncio do radar para o titular: [texto, classe] ou null se ainda dá para escolher. */
 function situacaoRadar(fila,registro){
  const e=fila&&fila.estado;
  if(registro)return registro;
  if(e==='enviada')return ['Inscrição enviada','avancou'];
  if(e==='pergunta_pendente')return ['Esperando você','acao'];
  if(e==='liberada'||e==='em_execucao')return ['Na fila do robô',''];
  return null;
 }
 /** Em qual portal o robô se inscreve. Sem o catálogo, só a Gupy. */
 const automatico=(catalogo,portal)=>{const p=String(portal||'').toLowerCase();return catalogo?catalogo.some(c=>c&&String(c.codigo).toLowerCase()===p&&c.inscricao===true):p==='gupy';};
 function dataHora(v){
  const s=String(v||'');if(!s)return '';const so=/^(\d{4})-(\d{2})-(\d{2})$/.exec(s);if(so)return so[3]+'/'+so[2]+'/'+so[1];
  const d=new Date(s);if(!Number.isFinite(d.getTime()))return '';const f=o=>new Intl.DateTimeFormat('pt-BR',{timeZone:'America/Sao_Paulo',...o}).format(d);
  return f({day:'2-digit',month:'2-digit',year:'numeric'})+' às '+f({hour:'2-digit',minute:'2-digit'});
 }

 /* ---------- estado da visita: fica entre as telas para abrir na hora ---------- */
 const NOVO=()=>({parte:'vagas',quadro:'enviadas',corte:'',busca:'',pagina:0,radarBusca:'',radarPagina:0,fila:null,filaEm:0,filaErro:null,radar:null,radarEm:0,radarErro:null,catalogo:null,nomes:new Map(),indice:null,recusas:new Map()});
 let st=NOVO(),ctx=null,tela=null,geracao=0;
 const lendo={};
 function limpar(){geracao++;st=NOVO();for(const k in lendo)delete lendo[k];tela=null;}

 /* ---------- rodapé ---------- */
 // Radar entra em Minhas vagas (as duas são listas de vagas); Fazer fica no meio, sempre a um toque.
 const ABAS=[['inicio','Início'],['match','Match'],['fazer','Fazer'],['cands','Minhas vagas'],['perfil','Perfil']],ICONE={cands:'vagas'};
 function rodape(nav){
  nav.classList.add('tt-abas');
  nav.replaceChildren(...ABAS.map(([k,t])=>{const a=n('a');a.href='#'+k;a.dataset.s=k;a.append(UI.icone(ICONE[k]||k),n('span',t));
   if(k==='fazer'){const e=n('em',null,'tq-badge');e.hidden=true;a.append(e);}return a;}));
 }

 /* ---------- Início ---------- */
 function inicio(){
  const casa=n('div');casa.id='inicio';casa.dataset.appScreen='inicio';
  const card=n('section',null,'card pv-inicio'),robo=n('p',null,'tt-robo'),frase=n('p',null,'faint'),acao=btn('','btn lime grande',()=>{});
  robo.append(n('span',''),n('span',''));card.append(n('h1','Sua busca de emprego'),robo,frase,acao);
  const kpis=n('div',null,'pv-numeros'),casas={};
  for(const [k,r,fn] of [['enviada','inscrições enviadas',()=>abrir('enviadas')],['hoje','enviadas hoje',()=>abrir('enviadas','hoje')],['match','para escolher',()=>ctx.ir('#match')],['fazer','esperando você',()=>ctx.ir('#fazer')]]){
   const b=btn(null,'kpi',fn),v=n('b','–','pv-num');b.append(v,n('span',r));casas[k]=v;kpis.append(b);}
  const ult=n('section',null,'card tt-ultimas'),tit=n('div',null,'tit-linha'),lista=n('div');tit.append(n('h2','Últimas inscrições'),btn('Ver todas','te-link',()=>abrir('enviadas')));ult.append(tit,lista);
  const pe=n('div',null,'tt-pe'),hora=n('p',null,'faint small'),atualizar=btn('Atualizar','te-link',()=>ctx.atualizar());hora.setAttribute('role','status');atualizar.id='atualizar-vivo';
  const linha=n('div',null,'tt-pe-l');linha.append(hora,atualizar);
  const completa=btn('Abrir a versão completa','btn peq',()=>ctx.versaoCompleta());completa.id='view-toggle';
  const mais=n('div',null,'tt-pe-b');mais.append(completa);pe.append(linha,mais);
  casa.append(card,kpis,ult,pe);
  return {casa,pintar(){
   const num=ctx.numeros(),r=ctx.resumo(),t=textosRobo(ctx.pausado()),fila=naFila(),esp=ctx.esperando(),match=r?.esteira_match;
   por(robo.firstChild,t.selo);robo.firstChild.hidden=!t.selo;robo.dataset.estado=ctx.pausado()===true?'pausado':ctx.pausado()===false?'ligado':'';
   por(robo.lastChild,fila==null?'':fila?plural(fila,'vaga na fila','vagas na fila'):'Fila vazia');robo.hidden=!t.selo&&fila==null;
   por(frase,t.inicio);
   const [txt,ir]=proximoPasso(esp||0,match||0);por(acao,txt);acao.onclick=()=>ctx.ir('#'+ir);
   // Sem a contagem no resumo (banco sem vagas_esperando), espera a da aba Fazer antes de sugerir o próximo passo.
   const conta=esp==null&&ctx.lendoFazer();const nova=conta&&!casas.fazer.classList.contains('esq');acao.disabled=conta;acao.classList.toggle('tt-esq',conta);casas.fazer.classList.toggle('esq',conta);if(nova)UI.alinhar(kpis);
   for(const [k,v] of [['enviada',num?.enviada],['hoje',num?.hoje],['match',match],['fazer',esp]])por(casas[k],v==null?'–':v);
   const ultimas=ctx.linhas().filter(v=>v.classe==='enviada').sort(ctx.porInscricao).slice(0,4);
   ctx.sincronizar(lista,ultimas.length?ultimas.map(v=>({k:v.chave,sig:JSON.stringify([v.empresa,v.vaga,v.status,v.data_inscricao]),fazer:()=>recente(v)})):[{k:'vazio',sig:String(!!num),fazer:()=>n('p',num?'As inscrições aparecem aqui assim que forem enviadas.':'Não foi possível carregar as inscrições.','faint small')}]);
   por(hora,ctx.erro()?'Falha ao atualizar'+(ctx.quando()?' · números das '+ctx.quando():''):ctx.quando()?'Atualizado às '+ctx.quando():'');
  }};
 }
 function recente(v){
  const b=btn(null,'recent-job',null);b.onclick=null;b.dataset.ficha=v.chave;b.setAttribute('aria-label','Ver ficha: '+(v.empresa||'empresa não informada'));
  const marca=n('span',(Array.from((v.empresa||'').trim())[0]||'•').toUpperCase(),'company-mark'),tx=n('span',null,'job-copy'),sm=n('small');marca.setAttribute('aria-hidden','true');
  const fim=v.status==='enviada_e_encerrada';sm.append(n('span',fim?'Encerrada':'Enviada',fim?'closed':'sent'),' · '+(dataHora(v.data_inscricao)||'data não informada'));
  tx.append(n('b',v.empresa||'Empresa não informada'),n('span',v.vaga||'Vaga não informada'),sm);b.append(marca,tx);return b;
 }

 /* ---------- dados da fila e do radar ---------- */
 const emFila=f=>f.estado==='liberada'||f.estado==='em_execucao';
 const naFila=()=>st.fila&&!st.parcial?st.fila.filter(emFila).length:ctx.resumo()?.esteira_fila??null;
 const aoVivo=()=>new Map((window.TalentOps.snapshot().radar||[]).map(r=>[r.source_key,r]));
 function ler(nome,fn){
  if(lendo[nome])return lendo[nome];const g=geracao;
  const p=fn(g).catch(e=>{if(g===geracao)st[nome+'Erro']=e;}).then(()=>{if(lendo[nome]===p)delete lendo[nome];if(g===geracao)pintar();});
  return lendo[nome]=p;
 }
 let versaoFila=0;
 const lerFila=()=>ler('fila',async g=>{
  const v=versaoFila,rows=[];
  for(;;){const a=await ctx.api('GET','/rest/v1/talent_fila_envio?select=source_key,portal,estado,aderencia,atualizado_em&order=source_key.asc&limit=1000&offset='+rows.length);
   if(!Array.isArray(a))throw Error('Resposta inválida do servidor.');rows.push(...a);if(a.length<1000)break;}
  if(g!==geracao||v!==versaoFila)return; // uma escolha feita durante a leitura vale mais que a leitura
  // Empresa e vaga vêm do radar já carregado; o que faltar é buscado aqui.
  const ops=aoVivo(),faltam=[];
  for(const f of rows)if(emFila(f)&&!st.nomes.has(f.source_key)){const r=ops.get(f.source_key);if(r)st.nomes.set(f.source_key,r);else if(/^[\w:.-]+$/.test(f.source_key))faltam.push(f.source_key);}
  const lotes=[];for(let i=0;i<faltam.length;i+=50)lotes.push(faltam.slice(i,i+50));
  const achados=await Promise.all(lotes.map(l=>ctx.api('GET','/rest/v1/talent_cloud_radar?select=source_key,portal,empresa,vaga,local,link&source_key=in.('+encodeURIComponent(l.map(s=>'"'+s+'"').join(','))+')').catch(()=>[])));
  if(g!==geracao||v!==versaoFila)return;
  for(const r of achados.flat())if(r?.source_key)st.nomes.set(r.source_key,r);
  st.fila=rows;st.parcial=false;st.filaEm=Date.now();st.filaErro=null;
 });
 const lerRadar=()=>ler('radar',async g=>{
  const [rows,cat]=await Promise.all([ctx.api('POST',RPC+'talent_radar_por_perfil?limit=500',{p_user_id:ctx.usuario()}),
   st.catalogo||ctx.api('GET','/rest/v1/talent_portais_catalogo?select=*').catch(()=>null)]);
  if(!Array.isArray(rows))throw Error('Resposta inválida do servidor.');
  if(g!==geracao)return;st.radar=rows;st.catalogo=Array.isArray(cat)?cat:null;st.radarEm=Date.now();st.radarErro=null;
 });
 /** Lê o que a tela aberta precisa. forcar: a pessoa pediu para atualizar. */
 function recarregar(forcar){
  if(!tela||!ctx.aberta())return;
  if(forcar||!st.fila||Date.now()-st.filaEm>VELHO)lerFila();
  if(st.parte==='radar'&&(forcar||!st.radar||Date.now()-st.radarEm>5*VELHO))lerRadar();
 }
 const filas=new Map();
 // Decisão repetida não mexia na fila (antes da migration 20261222210100): volta e decide de novo.
 async function gravarDecisao(sk,d){const f=x=>ctx.api('POST',RPC+'talent_match_decidir',{p_source_key:sk,p_decisao:x}),r=await f(d);if(!r?.repetida||d==='desfazer')return r;await f('desfazer');return f(d);}
 /** Grava a escolha: a tela muda na hora e volta se o banco recusar. */
 function decidir(sk,decisao,estado,aoFalhar,aoGravar){
  const antes=(st.fila||[]).find(f=>f.source_key===sk)||null,g=geracao;versaoFila++;if(!st.fila){st.fila=[];st.parcial=true;} // sem a leitura, a contagem continua sendo a do resumo
  const novo={source_key:sk,portal:antes?.portal||st.nomes.get(sk)?.portal||'',aderencia:antes?.aderencia??null,atualizado_em:new Date().toISOString(),estado};
  const trocar=(de,para)=>{const i=de?st.fila.indexOf(de):-1;if(i>=0){if(para)st.fila[i]=para;else st.fila.splice(i,1);}else if(para)st.fila.push(para);};
  trocar(antes,novo);pintar();
  const p=(filas.get(sk)||Promise.resolve()).then(()=>gravarDecisao(sk,decisao));
  filas.set(sk,p.catch(()=>{}));
  p.then(r=>{if(g!==geracao)return;versaoFila++;
   if(/^recusada_/.test(r?.fila||'')){st.recusas.set(sk,r.fila==='recusada_outro_site'?'Inscrito em outro site':'Já inscrito');trocar(novo,antes);pintar();}
   aoGravar?.(r);
  },e=>{if(g!==geracao)return;versaoFila++;if(st.fila.includes(novo)){trocar(novo,antes);pintar();aoFalhar(e);}});
 }

 /* ---------- Minhas vagas + Radar ---------- */
 function vagas(){
  const casa=n('section',null,'app-only');casa.id='app-cands';casa.dataset.appScreen='cands';
  const h1=n('h1','Minhas vagas'),seg=n('div',null,'tt-seg'),segs={};seg.setAttribute('role','tablist');seg.setAttribute('aria-label','Listas de vagas');
  for(const [k,t,hash] of [['vagas','Minhas vagas','#cands'],['radar','Radar','#operacao']]){const b=btn(null,'te-tab',()=>{if(st.parte!==k)ctx.ir(hash);});b.setAttribute('role','tab');b.append(n('span',t),n('b','–','te-tab-n'));segs[k]=b;seg.append(b);}
  const pv=painelVagas(),pr=painelRadar();casa.append(h1,seg,pv.el,pr.el);
  return {casa,pintar(){
   const radar=st.parte==='radar';por(h1,radar?'Seu radar':'Minhas vagas');
   for(const k in segs)segs[k].setAttribute('aria-selected',String(k===st.parte));
   const num=ctx.numeros();por(segs.vagas.lastChild,num?num.total:'–');por(segs.radar.lastChild,st.radar?st.radar.length+(st.radar.length===500?'+':''):'–');
   for(const k in segs)segs[k].lastChild.hidden=segs[k].lastChild.textContent==='–';
   pv.el.hidden=radar;pr.el.hidden=!radar;(radar?pr:pv).pintar();
  }};
 }
 const caixaBusca=(rotulo,aoMudar)=>{const i=n('input',null,'campo pv-busca');i.type='search';i.placeholder=rotulo;i.setAttribute('aria-label',rotulo);i.enterKeyHint='search';let t=0;i.oninput=()=>{clearTimeout(t);t=setTimeout(()=>aoMudar(i.value),200);};return i;};
 const mensagem=()=>{const p=n('p','','pv-msg');p.setAttribute('role','status');p.setAttribute('aria-live','polite');return p;};
 const avisar=(msg,t,acao)=>{msg.replaceChildren(document.createTextNode(t+' '));if(acao)msg.append(acao);};
 function aneis(v){const s=n('div',null,'te-score');s.dataset.nivel=window.TalentMatch.nivel(v);s.style.setProperty('--v',String(v));s.append(n('b',v),n('small','aderência'));s.title='Aderência '+v+' de 100';return s;}
 function topoCarta(empresa,vaga,meta,ader){const t=n('div',null,'pv-topo'),x=n('div');x.append(n('b',empresa||'Empresa não informada'),n('h2',vaga||'Vaga não informada'),n('p',meta.filter(Boolean).join(' · '),'faint small'));t.append(x);if(ader!=null)t.append(aneis(ader));return t;}
 const anuncio=(url,t,cls)=>{if(!UI.link(url))return null;const a=n('a',t,'btn'+(cls?' '+cls:''));a.href=url;a.target='_blank';a.rel='noopener noreferrer';return a;};
 const subir=()=>{const c=document.getElementById('conteudo');if(c)c.scrollTop=0;};
 const erroOuVazio=(k,erro,tentar,vazio)=>erro?{k:'erro',sig:k+(erro.message||''),fazer:()=>UI.falha(erro,tentar)}:{k:'vazio',sig:k,fazer:vazio};
 function carregando(lista,qtd,alt){if(lista.dataset.esq)return;lista.replaceChildren(...UI.esqueleto(qtd,alt).children);lista.dataset.esq='1';UI.alinhar(lista);}
 function pintarLista(lista,itens){if(lista.dataset.esq){lista.replaceChildren();delete lista.dataset.esq;}ctx.sincronizar(lista,itens);}

 function painelVagas(){
  const el=n('div'),frase=n('p',null,'faint'),abas=n('div',null,'pv-etapas'),cortes=n('div',null,'tt-cortes'),msg=mensagem(),lista=n('div',null,'pv-lista'),pag=n('div',null,'pv-paginas'),casas={};
  abas.setAttribute('role','tablist');abas.setAttribute('aria-label','Situação das vagas');cortes.setAttribute('role','group');cortes.setAttribute('aria-label','Dentro desta situação');
  const busca=caixaBusca('Buscar em todas as vagas',v=>{st.busca=v;st.pagina=0;pintarEl();});busca.value=st.busca;
  for(const [k,t] of QUADROS){const b=btn(null,'pv-etapa',()=>{if(st.quadro===k&&!st.busca&&!st.corte)return;msg.replaceChildren();st.quadro=k;st.corte='';st.busca=busca.value='';st.pagina=0;pintarEl();});b.setAttribute('role','tab');b.append(n('b','–'),n('span',t));casas[k]=b;abas.append(b);}
  el.append(frase,abas,cortes,busca,msg,lista,pag);
  const aderencias=()=>{const m=new Map();for(const f of st.fila||[])if(f.aderencia!=null)m.set(f.source_key,f.aderencia);return m;};
  function carta(v,ader){
   const f=ctx.fichaDe(v.chave),c=n('article',null,'pv-carta');c.dataset.ficha=v.chave;
   c.append(topoCarta(v.empresa,v.vaga,[f.local,v.portal],ader));
   const sit=n('div',null,'tt-sit');sit.append(n('span',v.rotulo,'tag '+ctx.tagClasse(v)));
   const etapa=v.classe==='enviada'?'Inscrição em '+(dataHora(v.data_inscricao)||'data não informada'):v.classe==='descartada'?(f.observacao||'Descartada sem inscrição.'):f.proximo_passo||ctx.dica(v.situacao);
   sit.append(n('p',String(etapa).slice(0,180),'faint small'));c.append(sit);
   const a=n('div',null,'pv-acoes'),b=btn('Ver ficha','btn lime',null);b.onclick=null;b.dataset.ficha=v.chave;a.append(b);const x=anuncio(v.link,v.classe==='enviada'?'Ver processo':'Abrir anúncio');if(x)a.append(x);c.append(a);return c;
  }
  function cartaFila(f){
   const r=st.nomes.get(f.source_key)||{},c=n('article',null,'pv-carta'),t=textosRobo(ctx.pausado());c.append(topoCarta(r.empresa,r.vaga,[r.local,UI.portal(r.portal||f.portal)],f.aderencia));
   const agora=f.estado==='em_execucao',sit=n('div',null,'tt-sit');sit.append(n('span',agora?'O robô está nela agora':'Na fila','tag'),n('p',agora?'O resultado aparece aqui quando ele terminar.':t.fila,'faint small'));c.append(sit);
   const a=n('div',null,'pv-acoes'),x=anuncio(r.link,'Abrir anúncio');if(x)a.append(x);
   // Só vaga do radar passa pela decisão do Match; candidatura começada na Gupy se resolve em Fazer.
   if(!agora&&/:portal:/.test(f.source_key))a.append(btn('Tirar da fila','btn pv-fraco',()=>tirar(f,r)));
   if(a.childElementCount)c.append(a);return c;
  }
  function tirar(f,r){
   const nome=r.vaga||'vaga',sk=f.source_key;
   avisar(msg,'“'+nome+'” saiu da fila.',btn('Desfazer','te-link',()=>{avisar(msg,'“'+nome+'” voltou para a fila.');decidir(sk,'direita','liberada',()=>avisar(msg,'Não deu para devolver “'+nome+'” à fila. Tente pelo Radar.'));}));
   decidir(sk,'esquerda','cancelada',e=>avisar(msg,'Não deu para tirar “'+nome+'” da fila.'+(e.status?'':' '+(e.message||'')),btn('Tentar de novo','te-link',()=>tirar(f,r))));
  }
  const norm=v=>String(v??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
  const daFila=q=>(st.fila||[]).filter(emFila).filter(f=>{if(!q)return true;const r=st.nomes.get(f.source_key)||{};return norm([r.empresa,r.vaga,f.portal].join(' ')).includes(norm(q.trim()));})
   .sort((a,b)=>(b.estado==='em_execucao')-(a.estado==='em_execucao')||(b.aderencia??-1)-(a.aderencia??-1)||a.source_key.localeCompare(b.source_key));
  const itemFila=f=>{const r=st.nomes.get(f.source_key)||{};return {k:'f:'+f.source_key,sig:JSON.stringify([r.empresa,r.vaga,r.local,r.link,f.estado,f.aderencia,ctx.pausado()]),fazer:()=>cartaFila(f)};};
  function pintarEl(){
   const num=ctx.numeros(),q=st.busca.trim();por(frase,textosRobo(ctx.pausado()).vagas);
   const conta={enviadas:num?.enviada,fila:naFila(),abertas:num?.em_aberto,descartadas:num?.descartada};
   for(const [k] of QUADROS){casas[k].setAttribute('aria-selected',String(!q&&k===st.quadro));por(casas[k].firstChild,conta[k]??'–');}
   // Recortes: hoje nas enviadas; de quem é o próximo passo nas em aberto.
   const op=q?[]:st.quadro==='enviadas'?[['','Todas',num?.enviada],['hoje','Hoje',num?.hoje]]:st.quadro==='abertas'?[['','Todas',num?.em_aberto],...ctx.situacoes().map(s=>[s.id,s.titulo,num?.[s.conta]])]:[];
   cortes.hidden=!op.length;cortes.classList.toggle('tt-dois',op.length===2);
   ctx.sincronizar(cortes,op.map(([id,t,c])=>({k:id||'todas',sig:t+(c??'')+(st.corte===id),fazer(){const b=btn(null,'chip',()=>{st.corte=id;st.pagina=0;pintarEl();});b.append(n('span',t),n('b',c??'–'));b.setAttribute('aria-pressed',String(st.corte===id));return b;}})));
   let itens;
   if(!q&&st.quadro==='fila'){
    if(!st.fila&&!st.filaErro){pag.replaceChildren();return carregando(lista,3,150);}
    itens=daFila('').map(itemFila);if(!itens.length)st.pagina=0;
   }else{
    if(!num){pag.replaceChildren();return pintarLista(lista,[erroOuVazio('n',Error(ctx.erro()||'Falha de conexão.'),()=>ctx.atualizar())]);}
    const ad=aderencias(),rows=ctx.filtrar(q?'todas':st.corte||FILTRO[st.quadro],q);
    itens=rows.map(v=>{const x=(v.origens||[]).map(o=>ad.get(String(o).replace(/^radar:/,''))).find(a=>a!=null),f=ctx.fichaDe(v.chave);return {k:v.chave,sig:JSON.stringify([v.empresa,v.vaga,v.rotulo,v.status,v.data_inscricao,v.link,f.local,f.proximo_passo,f.observacao,x]),fazer:()=>carta(v,x)};});
    if(q)itens=[...daFila(q).map(itemFila),...itens];
   }
   const total=Math.max(1,Math.ceil(itens.length/POR_PAGINA));st.pagina=Math.min(st.pagina,total-1);
   if(!itens.length){const e=QUADROS.find(x=>x[0]===st.quadro);itens=[erroOuVazio((q||st.quadro)+st.corte,st.quadro==='fila'&&!q&&!st.fila?.length?st.filaErro:null,()=>{st.filaErro=null;lerFila();pintarEl();},
    ()=>q?UI.vazia('Nada com esse nome','Tente outra empresa, cargo ou portal.'):st.corte==='hoje'?UI.vazia('Nenhuma inscrição hoje','As inscrições do dia aparecem aqui.'):UI.vazia(e[2],e[3],...(st.quadro==='fila'?[btn('Escolher no Match','btn lime',()=>ctx.ir('#match'))]:[])))];}
   pintarLista(lista,itens.slice(st.pagina*POR_PAGINA,(st.pagina+1)*POR_PAGINA));
   UI.paginar(pag,st.pagina,total,p=>{st.pagina=p;pintarEl();subir();});
  }
  return {el,pintar(){if(document.activeElement!==busca&&busca.value!==st.busca)busca.value=st.busca;pintarEl();}};
 }

 function painelRadar(){
  const el=n('div'),status=n('p','','faint small'),msg=mensagem(),lista=n('div',null,'pv-lista'),pag=n('div',null,'pv-paginas');
  const busca=caixaBusca('Buscar cargo ou empresa',v=>{st.radarBusca=v;st.radarPagina=0;pintarEl();});busca.value=st.radarBusca;
  el.append(n('p','Seleção inicial pelo seu perfil. “Quero” coloca a vaga na fila do robô. Nos portais “Só busca”, a inscrição é no site do anúncio.','faint'),status,busca,msg,lista,pag);
  // Vaga já registrada (inscrita, descartada, em aberto): a mesma regra da operação do portal.
  function registro(r){
   if(!st.indice||st.indice.v!==ctx.versao())st.indice={v:ctx.versao(),idx:window.TalentOps.indexRows(ctx.brutas())};
   const s=window.TalentOps.radarState({source_key:r.source_key,portal:r.portal,id_vaga:r.id_vaga??String(r.source_key).split(':').pop()},st.indice.idx);
   return s.r||s.label==='Conferir vaga'?[s.label,s.kind]:null;
  }
  function linha(r,sit,auto){
   const c=n('article',null,'pr pv-radar'),b=n('div'),lado=n('div',null,'pv-lado');
   b.append(n('b',r.empresa||'Empresa não informada'),n('div',r.vaga||'Vaga não informada'),n('div',[r.local,UI.portal(r.portal)].filter(Boolean).join(' · '),'faint'),n('div',r.criterio||'','faint small'));
   const a=anuncio(r.link,'Ver anúncio','peq');if(a)lado.append(a);
   if(sit)lado.append(n('span',sit[0],'tag '+(sit[1]||'')));else if(auto)lado.append(btn('Quero','btn peq lime',()=>quero(r)));else lado.append(n('span','Só busca','tag'));
   c.append(b,lado);return c;
  }
  function quero(r){
   const sk=r.source_key;st.nomes.set(sk,r);
   avisar(msg,'“'+(r.vaga||'Vaga')+'” '+textosRobo(ctx.pausado()).quero,btn('Desfazer','te-link',()=>{avisar(msg,'Escolha desfeita.');decidir(sk,'desfazer','cancelada',()=>avisar(msg,'Não deu para desfazer. A vaga continua na fila.'));}));
   decidir(sk,'direita','liberada',e=>avisar(msg,'Não deu para guardar “'+(r.vaga||'a vaga')+'”.'+(e.status?'':' '+(e.message||'')),btn('Tentar de novo','te-link',()=>quero(r))),
    x=>{if(/^recusada_/.test(x?.fila||''))avisar(msg,'“'+(r.vaga||'Vaga')+'” não entrou na fila: '+(x.fila==='recusada_outro_site'?'já existe inscrição em outro site.':'já existe inscrição.'));});
  }
  function pintarEl(){
   if(!st.radar||!st.fila&&!st.filaErro){
    pag.replaceChildren();if(st.radarErro&&!st.radar){por(status,'');return pintarLista(lista,[erroOuVazio('radar',st.radarErro,()=>{st.radarErro=null;lerRadar();if(!st.fila)lerFila();pintarEl();})]);}
    por(status,'Consultando seu perfil…');return carregando(lista,5,84);
   }
   por(status,st.radar.length+(st.radar.length===500?'+':'')+' oportunidades para análise · não são inscrições');
   const q=st.radarBusca.toLowerCase().trim(),rows=st.radar.filter(r=>[r.vaga,r.empresa,r.local].join(' ').toLowerCase().includes(q)),total=Math.max(1,Math.ceil(rows.length/POR_RADAR));st.radarPagina=Math.min(st.radarPagina,total-1);
   const fila=new Map((st.fila||[]).map(f=>[f.source_key,f]));
   const itens=rows.slice(st.radarPagina*POR_RADAR,(st.radarPagina+1)*POR_RADAR).map(r=>{const recusa=st.recusas.get(r.source_key),sit=recusa?[recusa,'']:situacaoRadar(fila.get(r.source_key),registro(r)),auto=automatico(st.catalogo,r.portal);
    return {k:r.source_key,sig:JSON.stringify([r.empresa,r.vaga,r.local,r.link,r.criterio,sit,auto]),fazer:()=>linha(r,sit,auto)};});
   pintarLista(lista,itens.length?itens:[{k:'vazio',sig:q,fazer:()=>UI.vazia('Nada nesta seleção',q?'Tente outro cargo ou empresa.':'O radar procura vagas novas ao longo do dia.')}]);
   UI.paginar(pag,st.radarPagina,total,p=>{st.radarPagina=p;pintarEl();subir();});
  }
  return {el,pintar:pintarEl};
 }

 /* ---------- ligação com o app ---------- */
 /** Abre Minhas vagas já no quadro certo (e, se vier, no recorte). */
 function abrir(quadro,corte=''){st.quadro=quadro;st.corte=corte;st.busca='';st.pagina=0;ctx.ir('#cands');}
 /** A rota manda: #operacao abre o Radar, #cands abre as vagas. */
 function rota(hash){st.parte=hash==='#operacao'?'radar':'vagas';recarregar(false);pintar();}
 function montar(host,nav,c){ctx=c;const a=inicio(),b=vagas();tela={a,b};host.prepend(a.casa,b.casa);rodape(nav);pintar();}
 function pintar(){if(!tela||!tela.a.casa.isConnected)return;tela.a.pintar();tela.b.pintar();}
 return {montar,pintar,abrir,rota,recarregar,limpar,textosRobo,puras:{textosRobo,proximoPasso,situacaoRadar,automatico,dataHora}};
})();
