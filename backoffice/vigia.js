// Monitoramento e Incidentes. Os dados e as notas do que fazer vêm do banco (dassh_monitor_painel), só para administrador com segundo fator.
// Usa as peças de backoffice.js, carregado logo depois.
let mon=null,monErro=null,monSo=false;
const monAberto=new Set(),NOTA_NIVEL={falha:2,atencao:1,ok:0};
const FEITO={abriu:'Abriu',mudou:'Mudou',voltou:'Voltou ao normal','caiu de novo':'Caiu de novo',assumir:'Assumido',nota:'Anotação'};
const dura=(a,b)=>{const m=Math.max(1,Math.round(((b?Date.parse(b):Date.now())-Date.parse(a))/60000));return m<60?m+' min':m<2880?Math.floor(m/60)+' h '+(m%60?m%60+' min':''):Math.round(m/1440)+' dias'};
async function monCarregar(token){
 try{mon=await api('POST','/rest/v1/rpc/dassh_monitor_painel',{},token);monErro=null}
 catch(e){monErro=e.status===404?'O vigia ainda não foi ligado no banco.':motivo(e)}
}
const monItem=c=>mon.itens.find(i=>i.codigo===c);
const monRoteiro=(i,causa)=>i&&(i.roteiros.find(r=>r.causa===causa)||i.roteiros.find(r=>r.causa==='inesperado'));
function lista(tag,itens,cls){const l=n(tag,null,cls);for(const t of itens)l.append(n('li',t));return l}
function roteiro(r){
 const d=n('div',null,'rot');
 d.append(n('p',r.impacto,'rot-i'),n('h4','O que fazer'),lista('ol',r.passos),n('h4','Possíveis causas'),lista('ul',r.possiveis));
 if(r.link)d.append(link('Abrir onde se resolve',r.link));
 return d;
}
function abrir(id){monAberto.has(id)?monAberto.delete(id):monAberto.add(id);render()}
function faixa(i){
 const f=n('div',null,'faixa'),h=i.horas||[];f.setAttribute('role','img');
 const ruins=h.filter(x=>x===2).length,med=h.filter(x=>x!=null).length;
 f.setAttribute('aria-label','Últimas 48 horas: '+(med?ruins?ruins+' hora(s) com falha':'sem falha':'sem medição'));
 for(const x of h)f.append(n('i',null,x==null?'':['ok','atencao','falha'][x]));
 return f;
}
async function agir(inc,acao,texto){
 const s=session,antes=structuredClone(mon),em=new Date().toISOString();
 inc.eventos.push({em,o:acao,...(texto?{texto}:{})});if(acao==='assumir')inc.assumido_em=em;
 render();
 try{if(!await api('POST','/rest/v1/rpc/dassh_monitor_agir',{p_incidente:inc.id,p_acao:acao,p_texto:texto||null},s.access_token))throw Error('O incidente já foi encerrado')}
 catch(e){if(session!==s)return;mon=antes;erroBg='não foi possível salvar. '+motivo(e);render()}
}
function linhaDoTempo(inc){
 const l=n('ol',null,'tempo');
 for(const e of inc.eventos.slice().reverse()){const x=n('li');x.append(n('strong',FEITO[e.o]||e.o),n('span',dt(e.em),'faint small'));if(e.texto)x.append(n('p',e.texto));l.append(x)}
 return l;
}
function cartaoIncidente(inc){
 const i=monItem(inc.codigo),r=monRoteiro(i,inc.causa),p=n('section',null,'panel inc '+inc.nivel),cab=n('div',null,'cab');
 cab.append(n('h3',r?r.titulo:inc.nome),selo(NIVEL[inc.nivel],inc.nivel));
 p.append(cab,n('p',inc.nome+' · '+inc.projeto+' · há '+dura(inc.aberto_em)+(inc.assumido_em?' · assumido':''),'faint small'),n('p',inc.texto));
 if(i&&i.suspeitos.length){const q=n('div',null,'susp');q.append(n('strong','Comece por aqui: '),n('span',i.suspeitos.join(' ')));p.append(q)}
 if(r)p.append(roteiro(r));
 const a=n('div',null,'inc-a'),dono=session?.papel!=='auditor';
 if(dono&&!inc.assumido_em)a.append(button('Assumir',()=>agir(inc,'assumir'),'primary'));
 a.append(button((monAberto.has(inc.id)?'Fechar':'Ver')+' histórico',()=>abrir(inc.id)));p.append(a);
 if(monAberto.has(inc.id)){
  if(dono){const f=n('div',null,'nota-f'),t=n('input');t.id='nota-'+inc.id;t.maxLength=600;t.placeholder='O que você fez ou descobriu';t.setAttribute('aria-label','Anotação do incidente');
   f.append(t,button('Anotar',()=>{const c=document.getElementById('nota-'+inc.id),v=c.value.trim();if(v){c.value='';agir(inc,'nota',v)}}));p.append(f)}
  p.append(linhaDoTempo(inc));
 }
 return p;
}
function linhaItem(i){
 const id='i:'+i.codigo,ab=monAberto.has(id),x=n('div',null,'mi '+(i.nivel||'neutro')),b=button(null,()=>abrir(id),'mi-b');b.setAttribute('aria-expanded',String(ab));
 const t=n('span',null,'mi-t');t.append(n('strong',i.nome),n('span',i.texto||'Ainda não medido.'));
 b.append(t,faixa(i),selo(NIVEL[i.nivel||'neutro'],i.nivel));x.append(b);
 if(ab){
  const d=n('div',null,'mi-d');
  lines(d,[['Última medição',ha(i.visto_em)],['Nesta situação desde',dt(i.desde)],['Disponível em 30 dias',i.dispo30==null?'Sem dado':num(i.dispo30)+'%']]);
  d.append(n('h4','Se quebrar, o que fazer'));
  for(const r of i.roteiros){const k=id+':'+r.causa,on=monAberto.has(k)||i.causa===r.causa,q=button(r.titulo,()=>abrir(k),'rot-b');q.setAttribute('aria-expanded',String(on));d.append(q);if(on)d.append(roteiro(r))}
  x.append(d);
 }
 return x;
}
function semVigia(c){const p=panel('Monitoramento indisponível');p.append(n('p',monErro||'Carregando…','faint'),button('Tentar de novo',()=>load(true),'primary'));c.append(p)}
function vMonitor(c){
 if(!mon)return semVigia(c);
 const ab=mon.incidentes.filter(x=>!x.resolvido_em),conta=k=>mon.itens.filter(i=>i.nivel===k).length,f=conta('falha'),a=conta('atencao'),velho=idadeMin(mon.medido_em)>12;
 const nivel=velho||f?'falha':a?'atencao':'ok',s=n('section',null,'panel sit '+nivel);
 s.append(n('h2',velho?'O vigia parou de medir':f?(f===1?'1 item com falha':f+' itens com falha'):a?(a===1?'1 item pede atenção':a+' itens pedem atenção'):'Tudo funcionando'),n('p','Medido '+ha(mon.medido_em)+', a cada 5 minutos.'+(monErro?' Não consegui atualizar agora.':''),'faint small'));
 if(velho)s.append(lista('ol',['Os números abaixo são antigos.','Veja se o Supabase está no ar e se o projeto está ativo.','Em Cron, confira as rotinas dassh-vigia-medir e dassh-vigia-colher.']));
 kpis(s,[['Funcionando',num(conta('ok'))],['Atenção',num(a)],['Com falha',num(f)],['Incidentes sem ninguém',num(ab.filter(x=>!x.assumido_em).length)]]);c.append(s);
 if(ab.length){c.append(n('h2','Resolver agora','tit-s'));const g=n('div',null,'cartoes');for(const x of ab)g.append(cartaoIncidente(x));c.append(g)}
 const h=n('div',null,'cab tit-s'),fl=button(monSo?'Ver todos':'Só com problema',()=>{monSo=!monSo;render()});fl.setAttribute('aria-pressed',String(monSo));h.append(n('h2','Todos os itens'),fl);c.append(h);
 const gs=new Map();for(const i of mon.itens){if(monSo&&i.nivel==='ok')continue;gs.has(i.grupo)||gs.set(i.grupo,[]);gs.get(i.grupo).push(i)}
 if(!gs.size)c.append(n('p','Nenhum item com problema.','faint'));
 for(const [g,is] of gs){const pior=is.reduce((m,i)=>(NOTA_NIVEL[i.nivel]||0)>(NOTA_NIVEL[m]||0)?i.nivel:m,'ok'),p=n('section',null,'panel');p.append(cabecalho(g,pior));for(const i of is)p.append(linhaItem(i));c.append(p)}
 nota(c,'A faixa mostra as últimas 48 horas, uma marca por hora.');
}
function vIncidentes(c){
 if(!mon)return semVigia(c);
 const f=mon.incidentes.filter(x=>x.resolvido_em),ab=mon.incidentes.length-f.length,p=panel('Resumo'),med=f.length?f.reduce((s,x)=>s+Date.parse(x.resolvido_em)-Date.parse(x.aberto_em),0)/f.length:null;
 kpis(p,[['Abertos',num(ab)],['Encerrados',num(f.length)],['Tempo médio até voltar',med==null?'Sem dado':dura(0,new Date(med).toISOString())]]);nota(p,'Conta os 40 mais recentes. O incidente abre e fecha sozinho pelas medições.');c.append(p);
 if(!mon.incidentes.length)c.append(n('p','Nenhum incidente registrado ainda.','faint'));
 for(const x of mon.incidentes){
  const s=n('section',null,'panel'),r=monRoteiro(monItem(x.codigo),x.causa),on=monAberto.has('h:'+x.id);
  s.append(cabecalho(r?r.titulo:x.nome,x.resolvido_em?'ok':x.nivel,x.resolvido_em?'Resolvido':NIVEL[x.nivel]),n('p',x.nome+' · '+dt(x.aberto_em)+' · '+(x.resolvido_em?'durou ':'há ')+dura(x.aberto_em,x.resolvido_em),'faint small'),n('p',x.texto));
  s.append(button((on?'Fechar':'Ver')+' histórico',()=>abrir('h:'+x.id)));if(on)s.append(linhaDoTempo(x));c.append(s);
 }
}
