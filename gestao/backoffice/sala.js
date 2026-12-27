// Somente as leituras já autorizadas pelo servidor. Nenhum nome de cliente na visão de TV.
const salaGrupos=[
 ['Web e rede',['Site e app','Tela do cliente','Domínio e rede']],
 ['APIs e funções',['Entrada e API','Funções']],
 ['Bancos de dados',['Banco']],
 ['Servidores e agentes',['Máquinas e agentes']],
 ['Conectores e MCPs',['Conexões e MCPs']],
 ['Automação',['Esteiras','Robô e radar']],
 ['Segurança',['Segurança']],
 ['Serviços externos',['Serviços externos','Fornecedores','Pagamento']],
 ['Monitoramento',['Back-office','Vigia']]
]
const salaNivel=i=>{
 if(!mon||idadeMin(mon.agora)>2||idadeMin(mon.agora)< -1)return 'neutro'
 const m=idadeMin(i.visto_em)
 const rapido=['estudio-meta-bloqueio','estudio-meta-midia','estudio-instagram-acesso'].includes(i.codigo)
 return m< -1||m>(rapido?2:12)||!['ok','atencao','falha'].includes(i.nivel)?'neutro':i.nivel
}
const salaOrdem=['falha','neutro','atencao','ok']
const salaRotulo={falha:'Falha',neutro:'Sem leitura',atencao:'Atenção',ok:'Normal'}
const salaPior=l=>salaOrdem.find(k=>l.some(i=>salaNivel(i)===k))||'neutro'
let salaFiltro='',salaCelula=''
function salaLimpar(){salaFiltro='';salaCelula=''}
function salaTV(){
 if(document.fullscreenElement)document.exitFullscreen().catch(()=>{})
 else document.documentElement.requestFullscreen().catch(()=>{})
}
function salaLista(l,abertos){
 const box=n('section',null,'noc-box noc-alertas'),head=n('header')
 const filtrados=l.filter(i=>(!salaFiltro?salaCelula||salaNivel(i)!=='ok':salaNivel(i)===salaFiltro))
 const r=filtrados.sort((a,b)=>salaOrdem.indexOf(salaNivel(a))-salaOrdem.indexOf(salaNivel(b))||
  Number(!!abertos.get(a.codigo)?.assumido_em)-Number(!!abertos.get(b.codigo)?.assumido_em)||
  (Date.parse(a.desde)||0)-(Date.parse(b.desde)||0))
 head.append(n('h2',(salaCelula?salaCelula.split('|').join(' · '):salaRotulo[salaFiltro]||'Prioridades')+'  ·  '+r.length))
 if(salaFiltro||salaCelula)head.append(button('Limpar',()=>{salaLimpar();render()}))
 else head.append(button('Incidentes',()=>irPara('incidentes')))
 const lista=n('div',null,'noc-lista')
 if(!salaFiltro&&!salaCelula){
  const sem=l.filter(i=>abertos.has(i.codigo)&&!abertos.get(i.codigo).assumido_em).length
  if(sem)head.firstChild.append(n('small',' · '+sem+' sem responsável'))
 }
 for(const i of r){
  const k=salaNivel(i),inc=abertos.get(i.codigo),b=button(null,abrirItem(i.codigo),'noc-evento '+k)
  const desc=n('span'),tempo=n('span',null,'noc-tempo')
  desc.append(n('strong',i.nome),n('small',i.projeto+' · '+(k==='neutro'?'Última leitura '+ha(i.visto_em):inc?(inc.assumido_em?'Assumido':'Sem responsável'):i.grupo)))
  tempo.append(n('b',salaRotulo[k]),n('small',k==='neutro'?'Verificar':ha(inc?.aberto_em||i.desde||i.visto_em)))
  b.append(desc,tempo);lista.append(b)
 }
 if(!r.length)lista.append(n('p',l.length?'Nenhum item nessa seleção.':'Sem itens medidos.','vazio'))
 box.append(head,lista);return box
}
function salaHistorico(itens){
 const box=n('section',null,'noc-box noc-hist'),head=n('header')
 head.append(n('h2','Últimas 48 horas'),n('span','Itens por estado · Brasília'))
 const bars=n('div',null,'noc-horas')
 for(let j=0;j<48;j++){
  const a=itens.map(i=>i.horas?.[j]),tem=a.filter(x=>x!=null),f=a.filter(x=>x===2).length,t=a.filter(x=>x===1).length
  const bar=n('i')
  for(const [k,q] of [['neutro',a.length-tem.length],['ok',tem.length-f-t],['atencao',t],['falha',f]]){
   if(q){const parte=n('span',null,k);parte.style.flexGrow=String(q);bar.append(parte)}
  }
  const hora=new Date(Date.parse(mon.agora)-(47-j)*3600000).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo',day:'2-digit',month:'2-digit',hour:'2-digit'})
  bar.title=hora+' · '+(tem.length-f-t)+' normais · '+f+' com falha · '+t+' em atenção · '+(a.length-tem.length)+' sem dado'
  bar.setAttribute('role','img');bar.setAttribute('aria-label',bar.title)
  bars.append(bar)
 }
 const rot=n('div',null,'noc-eixo')
 for(const x of ['47 h atrás','36 h','24 h','12 h','Hora atual'])rot.append(n('span',x))
 box.append(head,bars,rot);return box
}
function vSala(c){
 const tv=n('div',null,'noc'),top=n('header',null,'noc-top'),marca=n('div',null,'noc-marca'),logo=n('img')
 logo.src='/gestao/backoffice/marca.svg';logo.alt=''
 marca.append(logo,n('strong','DASSH'),n('h1','Sala técnica'))
 const leitura=n('div',null,'noc-leitura')
 const ruim=!!(monErro||erroBg||!mon||idadeMin(mon.agora)>2||idadeMin(mon.medido_em)>12||idadeMin(mon.agora)< -1)
 leitura.append(n('span',ruim?'Dados desatualizados':'Consulta ativa',ruim?'noc-ruim':'noc-vivo'),n('small',mon?.agora?dt(mon.agora)+' BRT':'Sem consulta'))
 const nav=n('div',null,'noc-nav')
 for(const [id,t] of [['todos','Todos'],...projetos().map(p=>[slug(p),p])]){
  const b=button(t,()=>irPara('sala',id));b.setAttribute('aria-pressed',String(id===proj));nav.append(b)
 }
 const sair=button('Painel',()=>{if(document.fullscreenElement)salaTV();irPara('painel')})
 top.append(marca,nav,leitura)
 if(document.fullscreenEnabled)top.append(button(document.fullscreenElement?'Sair da TV':'Tela cheia',salaTV))
 top.append(sair);tv.append(top);c.append(tv)
 if(!mon){tv.append(n('p',monErro||'Aguardando o monitor...'));return}
 const itens=mon.itens.filter(doProjeto),ps=[...new Set(itens.map(x=>x.projeto))].sort((a,b)=>a.localeCompare(b))
 if(salaCelula&&!ps.includes(salaCelula.split('|')[0]))salaLimpar()
 if(!itens.length){tv.append(n('p','Nenhum item disponível para este acesso.'));return}
 const conta=k=>itens.filter(i=>salaNivel(i)===k).length
 const abertos=new Map(incDoProjeto().filter(x=>!x.resolvido_em).map(x=>[x.codigo,x]))
 const stats=n('div',null,'noc-stats')
 const total=n('div',null,'noc-total'),anel=n('div',null,'noc-anel'),legenda=n('div')
 const pct=100*conta('ok')/itens.length
 anel.style.setProperty('--pct',pct+'%');anel.append(n('b',Math.floor(pct)+'%'))
 legenda.append(n('strong',itens.length+' verificações'),n('small','Em estado normal'))
 total.append(anel,legenda);stats.append(total)
 for(const [k,t] of [['ok','Normais'],['falha','Falhas'],['atencao','Em atenção'],['neutro','Sem leitura']]){
  const b=button(null,()=>{salaCelula='';salaFiltro=salaFiltro===k?'':k;render()},'noc-stat '+k)
  b.setAttribute('aria-pressed',String(k===salaFiltro))
  b.append(n('strong',conta(k)),n('span',t));stats.append(b)
 }
 const mapa=n('section',null,'noc-box noc-mapa'),cab=n('header')
 cab.append(n('h2','Integridade por camada'),n('span','Normais / total'))
 const grid=n('div',null,'noc-grid');grid.style.setProperty('--ps',ps.length)
 grid.append(n('span','Infraestrutura'))
 for(const p of ps)grid.append(n('strong',p))
 const extras=[...new Set(itens.map(i=>i.grupo).filter(g=>!salaGrupos.some(x=>x[1].includes(g))))]
 let selecionados=itens
 for(const [nome,grupos] of [...salaGrupos,...extras.map(g=>[g,[g]])]){
  const linha=itens.filter(i=>grupos.includes(i.grupo))
  if(!linha.length)continue
  grid.append(n('span',nome))
  for(const p of ps){
   const l=linha.filter(i=>i.projeto===p),id=p+'|'+nome
   if(!l.length){grid.append(n('span','Sem monitor','noc-ausente'));continue}
   if(salaCelula===id)selecionados=l
   const k=salaPior(l),b=button(null,()=>{salaFiltro='';salaCelula=salaCelula===id?'':id;render()},'noc-cel '+k)
   b.setAttribute('aria-pressed',String(salaCelula===id));b.setAttribute('aria-label',nome+' · '+p+' · '+salaRotulo[k])
   const led=n('span',null,'noc-led')
   for(const i of l){const x=n('i',null,salaNivel(i));x.title=i.nome+' · '+salaRotulo[salaNivel(i)];led.append(x)}
   b.append(led,n('b',l.filter(i=>salaNivel(i)==='ok').length+' / '+l.length));grid.append(b)
  }
 }
 mapa.append(cab,grid)
 if(salaCelula&&!selecionados.some(i=>i.projeto===salaCelula.split('|')[0]))salaLimpar()
 const main=n('div',null,'noc-main');main.append(mapa,salaLista(selecionados,abertos))
 tv.append(stats,main,salaHistorico(selecionados))
}
document.addEventListener('fullscreenchange',()=>{if(tab==='sala'&&shell)render()})
