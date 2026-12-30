// Vigia: dados, notas do que fazer e a gaveta de detalhe. Tudo vem do banco (dassh_monitor_painel), só para administrador.
// O vigia confere se esta página traz a marca vMonitor.
let mon=null,monErro=null,gav=null,gavFoco=null;
const monAberto=new Set(),NOTA_NIVEL={falha:2,atencao:1,ok:0};
const FEITO={abriu:'Abriu',mudou:'Mudou',voltou:'Voltou ao normal','caiu de novo':'Caiu de novo',assumir:'Assumido',nota:'Anotação'};
const dura=(a,b)=>{const m=Math.max(1,Math.round(((b?Date.parse(b):Date.now())-Date.parse(a))/60000));return m<60?m+' min':m<2880?Math.floor(m/60)+' h '+(m%60?m%60+' min':''):Math.round(m/1440)+' dias'};
async function monCarregar(token){
 const s=session,g=generation;
 try{const x=await api('POST','/rest/v1/rpc/dassh_monitor_painel',{},token);if(s!==session||g!==generation)return;mon=x;monErro=null}
 catch(e){if(s!==session||g!==generation)return;if(e.status===401||e.status===403)throw e;monErro=e.status===404?'O vigia ainda não foi ligado no banco.':motivo(e)}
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
 for(const e of inc.eventos.slice().reverse()){const x=n('li');x.append(n('strong',FEITO[e.o]||e.o),n('span',dc(e.em),'faint small'));if(e.por)x.append(n('span',' · '+e.por,'faint small'));if(e.texto)x.append(n('p',e.texto));l.append(x)}
 return l;
}
// ---- gaveta: o detalhe de um item ou incidente abre ao lado, sem tirar a pessoa da lista
function gavetaAbrir(g){gavFoco=document.activeElement;gav=g;render();shell.gaveta.querySelector('button')?.focus()}
function gavetaFechar(){if(!gav)return;gav=null;render();if(gavFoco?.isConnected)gavFoco.focus();gavFoco=null}
function gavetaCorpo(){
 if(gav.tipo.startsWith('code'))return codeGaveta(gav);
 const c=n('div'),inc=gav.tipo==='inc'?mon?.incidentes.find(x=>x.id===gav.id):null,i=monItem(inc?inc.codigo:gav.id);if(!i&&!inc)return null;
 const aberto=inc||mon.incidentes.find(x=>x.codigo===i.codigo&&!x.resolvido_em),r=monRoteiro(i,inc?inc.causa:i.causa),nivel=inc?(inc.resolvido_em?'ok':inc.nivel):i.nivel,cab=n('header',null,'gv-h'),t=n('div');
 t.append(n('h2',inc&&r?r.titulo:i.nome),n('p',(inc?inc.nome+' · ':'')+(i||inc).grupo+' · '+(i||inc).projeto));const x=button('Fechar',gavetaFechar);cab.append(t,x);c.append(cab);
 const b=n('div',null,'gv-c');c.append(b);
 if(!inc&&i&&salaNivel(i)==='neutro')b.append(estado('atencao','Sem leitura atual · estado anterior abaixo'));
 b.append(estado(nivel,inc?.resolvido_em?'Resolvido':NIVEL[nivel||'neutro']),n('p',inc?inc.texto:i.texto||'Ainda não medido.','gv-t'));
 if(i?.suspeitos.length){const q=n('p',null,'susp');q.append(n('strong','Comece por aqui: '),i.suspeitos.join(' '));b.append(q)}
 if(aberto&&!aberto.resolvido_em&&podeAgir()){
  const a=n('div',null,'gv-a');if(!aberto.assumido_em)a.append(button('Assumir',()=>agir(aberto,'assumir'),'primary'));else a.append(n('span','Assumido '+ha(aberto.assumido_em),'faint'));b.append(a);
  const f=n('div',null,'nota-f'),e=n('input');e.id='nota-inc';e.maxLength=600;e.placeholder='O que você fez ou descobriu';e.setAttribute('aria-label','Anotação do incidente');
  f.append(e,button('Anotar',()=>{const k=document.getElementById('nota-inc'),z=k.value.trim();if(z){k.value='';agir(aberto,'nota',z)}}));b.append(f)}
 if(r&&nivel!=='ok')b.append(n('h3','O que isso causa'),roteiro(r));
 const l=[['Projeto',(i||inc).projeto]];if(inc)l.push(['Começou',dc(inc.aberto_em)],[inc.resolvido_em?'Durou':'Aberto há',dura(inc.aberto_em,inc.resolvido_em)]);
 if(i)l.push(['Última medição',ha(i.visto_em)],['Nesta situação desde',dc(i.desde)],['Disponível em 30 dias',i.dispo30==null?'Sem dado':num(i.dispo30)+'%']);
 b.append(n('h3','Dados'));pares(b,l);if(i)b.append(n('p','Últimas 48 horas','faint'),faixa(i));
 if(aberto)b.append(n('h3','Histórico'),linhaDoTempo(aberto));
 const outros=(i?.roteiros||[]).filter(z=>nivel==='ok'||z!==r);
 if(outros.length){b.append(n('h3','Se quebrar, o que fazer'));for(const z of outros){const k=i.codigo+':'+z.causa,on=monAberto.has(k),q=button(z.titulo,()=>abrir(k),'rot-b');q.setAttribute('aria-expanded',String(on));b.append(q);if(on)b.append(roteiro(z))}}
 return c;
}
function gavetaPintar(){
 const g=shell.gaveta,c=gav&&gavetaCorpo(),nova=c&&g.dataset.de!==gav.tipo+gav.id;if(!c)gav=null;
 g.classList.toggle('on',!!c);g.inert=!c;shell.fundo.classList.toggle('on',!!c);if(!c){g.dataset.de='';return}
 if(nova){g.dataset.de=gav.tipo+gav.id;g.replaceChildren(...c.childNodes);g.scrollTop=0;const h=g.querySelector('h2');h.id='gv-t'}
 else{c.querySelector('h2').id='gv-t';const w=g.cloneNode(false);w.replaceChildren(...c.childNodes);morph(g,w)}
}
addEventListener('keydown',e=>{if(e.key==='Escape'&&!document.querySelector('dialog[open]')){gavetaFechar();document.body.classList.remove('menu')}});
