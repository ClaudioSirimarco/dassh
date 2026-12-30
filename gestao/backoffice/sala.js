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
 const rapido=['estudio-meta-bloqueio','estudio-meta-midia','estudio-instagram-acesso','estudio-google-data','estudio-google-analytics'].includes(i.codigo)
 return m< -1||m>(rapido?2:12)||!['ok','atencao','falha'].includes(i.nivel)?'neutro':i.nivel
}
const salaOrdem=['falha','neutro','atencao','ok']
const salaRotulo={falha:'Falha',neutro:'Sem leitura',atencao:'Atenção',ok:'Normal'}
const salaPior=l=>salaOrdem.find(k=>l.some(i=>salaNivel(i)===k))||'neutro'
let salaFiltro='',salaCelula=''
let paginaNoc=0
function salaLimpar(){paginaNoc=0;salaFiltro='';salaCelula=''}
function salaTV(){
 if(document.fullscreenElement)document.exitFullscreen().catch(()=>{})
 else document.documentElement.requestFullscreen().catch(()=>{})
}
const nocCor={ok:'#3ce2b1',falha:'#ff687e',atencao:'#ffbb55',neutro:'#9daeca'}
function vetorNoc(tag,attrs={},txt){
 const e=document.createElementNS('http://www.w3.org/2000/svg',tag)
 for(const [k,v] of Object.entries(attrs))e.setAttribute(k,v)
 if(txt!=null)e.textContent=txt
 return e
}
function medidorNoc(nome,itens,cor,acao){
 const q=itens.filter(i=>salaNivel(i)==='ok').length,total=itens.length,p=total?q/total:0
 const medido=itens.some(i=>salaNivel(i)!=='neutro')
 const b=button(null,acao,'dial')
 b.style.setProperty('--dial',cor)
 const s=vetorNoc('svg',{viewBox:'0 0 240 173','aria-hidden':'true'})
 const pos=(v,r)=>{const a=(149+242*v)*Math.PI/180;return [120+r*Math.cos(a),110+r*Math.sin(a)]}
 const arc=(a,z,r)=>'M'+pos(a,r)+' A'+r+' '+r+' 0 '+(z-a>180/242?1:0)+' 1 '+pos(z,r)
 const pista=(v,col,w,cls)=>vetorNoc('path',{d:arc(0,v,87),fill:'none',stroke:col,'stroke-width':w,'stroke-linecap':'round',class:cls})
 s.append(pista(1,'#253650',11,'base'))
 if(q)s.append(pista(p,cor,10,'ac'))
 for(let j=0;j<=50;j++){
  const [x1,y1]=pos(j/50,98),[x2,y2]=pos(j/50,j%5===0?106:102)
  s.append(vetorNoc('line',{x1,y1,x2,y2,stroke:j/50<=p&&q?cor:'#475975','stroke-width':j%5===0?2:1}))
 }
 for(const j of [0,.25,.5,.75,1]){
  const [x,y]=pos(j,69)
  s.append(vetorNoc('text',{x,y:y+3,fill:'#a3b5cc','text-anchor':'middle','font-size':10},j*100))
 }
 if(medido){
  const [x,y]=pos(p,87),[a,b1]=pos(p,54)
  s.append(vetorNoc('circle',{cx:x,cy:y,r:5,fill:'#f6fcff',stroke:cor,'stroke-width':2}))
  s.append(vetorNoc('path',{d:'M'+[a,b1]+' L'+pos(p-.018,14)+' L'+pos(p+.018,14)+' Z',fill:'#f1f8ff'}))
 }
 s.append(vetorNoc('circle',{cx:120,cy:110,r:16,fill:'#192941',stroke:'#42597a'}),vetorNoc('circle',{cx:120,cy:110,r:6,fill:cor}))
 s.append(vetorNoc('text',{x:120,y:163,'text-anchor':'middle',fill:'white','font-size':33,'font-weight':740},medido?(q===total?100:Math.min(99.9,Math.round(p*1000)/10)).toLocaleString('pt-BR')+'%':'—'))
 b.append(n('strong',nome),s,n('small',medido?q+' de '+total+' normais':'Sem leitura'))
 b.setAttribute('aria-label',nome+', '+(medido?q+' de '+total+' verificações normais':'sem leitura'))
 return b
}
function serieNoc(l,k){
 const z={ok:0,atencao:1,falha:2}
 return Array.from({length:48},(_,j)=>l.reduce((a,i)=>a+Number(k==='neutro'?i.horas?.[j]==null:i.horas?.[j]===z[k]),0))
}
function graficoNoc(l,tipos,mini=false){
 const w=mini?150:560,h=mini?48:150,m=mini?2:9
 const s=vetorNoc('svg',{viewBox:'0 0 '+w+' '+h,preserveAspectRatio:'none',class:mini?'minigraf':'curvas',role:'img'})
 const series=tipos.map(k=>serieNoc(l,k))
 const teto=Math.max(1,...series.flat()),piso=mini?Math.max(0,Math.min(...series.flat())-1):0
 const max=mini?teto:Math.ceil(teto/4)*4
 const x=j=>m+j*(w-2*m)/47,y=v=>h-m-(v-piso)/(max-piso)*(h-2*m)
 s.setAttribute('aria-label','Últimas 48 horas · '+tipos.map((k,j)=>salaRotulo[k]+' máximo '+Math.max(...series[j])).join(', '))
 if(!mini)for(let j=0;j<=4;j++){
  s.append(vetorNoc('line',{x1:m,x2:w-m,y1:y(j*max/4),y2:y(j*max/4),stroke:'#2a3b54','stroke-dasharray':'4 4'}))
 }
 series.forEach((vals,j)=>{
  const k=tipos[j],cor=nocCor[k],path=vals.map((v,i)=>(i?'L':'M')+x(i)+' '+y(v)).join(' ')
  s.append(vetorNoc('path',{d:path+' V'+(h-m)+' H'+m+' Z',fill:cor,opacity:mini?.12:.09}))
  s.append(vetorNoc('path',{d:path,stroke:cor,fill:'none','stroke-linejoin':'round','stroke-width':mini?1.6:2.7,'vector-effect':'non-scaling-stroke'}))
  if(!mini)s.append(vetorNoc('circle',{cx:x(47),cy:y(vals[47]),r:4,fill:cor}))
 })
 if(!mini){
  for(let i=0;i<48;i++){
   const area=vetorNoc('rect',{x:x(i)-5.8,y:0,width:11.6,height:h,fill:'transparent'})
   const t=new Date(Date.parse(mon.agora)-(47-i)*36e5).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo',day:'numeric',month:'numeric',hour:'2-digit'})
   area.append(vetorNoc('title',{},t+' · '+tipos.map((k,j)=>salaRotulo[k]+' '+series[j][i]).join(' · ')))
   s.append(area)
  }
 }
 const div=n('div',null,mini?'spark':'plot')
 if(!mini){const eixo=n('div',null,'ey');for(let j=4;j>=0;j--)eixo.append(n('span',max*j/4));div.append(eixo)}
 div.append(s);return div
}
function painelNoc(titulo,sub,cls){
 const d=n('section',null,'placa '+cls),h=n('header')
 h.append(n('h2',titulo),n('small',sub));d.append(h);return d
}
function torresNoc(l){
 const tit=innerWidth<560?['Web','APIs','BD','Hosts','MCPs','Auto.','Seg.','Ext.','Vigia']:['Web / rede','APIs','Bancos','Servidores','Conectores','Automação','Segurança','Externos','Monitor']
 const extras=[...new Set(l.map(i=>i.grupo).filter(g=>!salaGrupos.some(x=>x[1].includes(g))))]
 const grupos=[...salaGrupos,...extras.map(g=>[g,[g]])].map(([nome,gs],j)=>({nome,rot:tit[j]||nome,dados:l.filter(i=>gs.includes(i.grupo))})).filter(x=>x.dados.length)
 const painel=painelNoc('Infraestrutura','Normais / total','infra'),torres=n('div',null,'torres')
 const max=Math.max(...grupos.map(x=>x.dados.length))
 for(const {nome,rot,dados} of grupos){
  const normal=dados.filter(i=>salaNivel(i)==='ok').length
  const b=button(null,()=>{salaCelula=salaCelula===nome?'':nome;salaFiltro='';paginaNoc=0;render()},'torre '+salaPior(dados))
  b.setAttribute('aria-pressed',String(salaCelula===nome))
  b.title=nome+' · '+normal+' de '+dados.length+' normais'
  b.setAttribute('aria-label',b.title)
  const stack=n('span',null,'rack')
  stack.style.setProperty('--andares',max)
  const ordenado=dados.slice().sort((a,b)=>salaOrdem.indexOf(salaNivel(b))-salaOrdem.indexOf(salaNivel(a)))
  for(let j=0;j<max;j++){
   const i=ordenado[j],x=n('i',null,i?salaNivel(i):'livre')
   if(i)x.title=i.projeto+' · '+i.nome+' · '+salaRotulo[salaNivel(i)]
   stack.append(x)
  }
  b.append(n('strong',normal+' / '+dados.length),stack,n('small',rot));torres.append(b)
 }
 painel.append(torres)
 return [painel,grupos.find(x=>x.nome===salaCelula)?.dados||l]
}
function eventosNoc(l){
 const abertos=new Map(incDoProjeto().filter(x=>!x.resolvido_em).map(x=>[x.codigo,x]))
 const dados=l.filter(i=>salaFiltro?salaNivel(i)===salaFiltro:salaCelula||salaNivel(i)!=='ok')
 dados.sort((a,b)=>salaOrdem.indexOf(salaNivel(a))-salaOrdem.indexOf(salaNivel(b))||
 Number(!!abertos.get(a.codigo)?.assumido_em)-Number(!!abertos.get(b.codigo)?.assumido_em)||
 (Date.parse(a.desde)||0)-(Date.parse(b.desde)||0))
 const total=dados.length,limite=innerWidth<700||innerHeight<=570&&innerWidth>innerHeight?6:16,pags=Math.ceil(total/limite)
 paginaNoc=Math.max(0,Math.min(paginaNoc,pags-1))
 const sem=dados.filter(i=>abertos.has(i.codigo)&&!abertos.get(i.codigo).assumido_em).length
 const box=painelNoc((salaCelula||salaRotulo[salaFiltro]||'Prioridades')+' · '+total,sem?sem+' sem responsável':'','eventos'),h=box.firstChild
 if(pags>1){
  const mudar=v=>{paginaNoc=(paginaNoc+v+pags)%pags;render()}
  h.append(button('‹',()=>mudar(-1)),n('small',(paginaNoc+1)+' / '+pags),button('›',()=>mudar(1)))
 }
 if(salaFiltro||salaCelula)h.append(button('Limpar',()=>{salaLimpar();render()}))
 else h.append(button('Incidentes',()=>irPara('incidentes')))
 const grid=n('div',null,'alertas')
 for(const i of dados.slice(paginaNoc*limite,(paginaNoc+1)*limite)){
  const k=salaNivel(i),a=abertos.get(i.codigo),b=button(null,abrirItem(i.codigo),'evento '+k)
  const t=n('span',i.nome),tempo=ha(k==='neutro'?i.visto_em:a?.aberto_em||i.desde||i.visto_em).replace('agora há pouco','agora')
  b.title=i.projeto+' · '+i.nome+' · '+salaRotulo[k]+' · '+tempo
  b.setAttribute('aria-label',b.title)
  b.append(n('i',({falha:'!',atencao:'!',ok:'✓',neutro:'?'})[k]),n('small',i.projeto),t,n('time',tempo.replace('há ','')))
  grid.append(b)
 }
 if(!total)grid.append(n('p','Nenhum item nessa seleção.','vazio'))
 box.append(grid);return box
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
 if(!itens.length){tv.append(n('p','Nenhum item disponível para este acesso.'));return}
 const med=n('div',null,'medidores')
 const dial=n('div',null,'placa instrumentos')
 const gs=ps.length===1?[[ps[0],itens],ps[0]==='Domínio'?['Web e DNS',itens.filter(i=>i.grupo!=='Segurança')]:['Bancos',itens.filter(i=>i.grupo==='Banco')],['Segurança',itens.filter(i=>i.grupo==='Segurança')]]:[['Geral',itens],...ps.slice(0,4).map(p=>[p,itens.filter(i=>i.projeto===p)])]
 for(const [j,[nome,l]] of gs.entries()){
  const ir=()=>{if(ps.length>1&&j)irPara('sala',slug(nome));else if(ps.length===1&&j===2)irPara('seguranca');else if(ps.length===1&&j===1)irPara(ps[0]==='Domínio'?'front':'banco');else{salaLimpar();render()}}
  dial.append(medidorNoc(nome,l,['#3ce2b1','#5ec6ff','#b29aff','#ffc268','#ff8fb1'][j],ir))
 }
 const valores=n('div',null,'valores')
 for(const [k,t] of [['ok','Normais'],['falha','Falhas'],['atencao','Em atenção'],['neutro','Sem leitura']]){
  const b=button(null,()=>{salaCelula='';salaFiltro=salaFiltro===k?'':k;paginaNoc=0;render()},'placa valor '+k)
  b.setAttribute('aria-pressed',String(k===salaFiltro))
  const info=n('span')
  info.append(n('small',t),n('strong',itens.filter(i=>salaNivel(i)===k).length))
  b.append(info,graficoNoc(itens,[k],true));b.title=t+' · últimas 48 horas';valores.append(b)
 }
 med.append(dial,valores)
 const [infra,l]=torresNoc(itens),mid=n('div',null,'centro'),hist=painelNoc('Últimas 48 horas',salaCelula||'Todos os itens','hist')
 const legenda=n('div',null,'legenda')
 for(const [k,rot] of [['falha','Falhas'],['atencao','Atenção'],['neutro','Sem leitura']])legenda.append(n('span',rot,k))
 const eixo=n('div',null,'ex')
 for(const t of ['−47 h','−36 h','−24 h','−12 h','Agora'])eixo.append(n('span',t))
 hist.append(legenda,graficoNoc(l,['neutro','atencao','falha']),eixo)
 mid.append(infra,hist);tv.append(med,mid,eventosNoc(l))
}
document.addEventListener('fullscreenchange',()=>{if(tab==='sala'&&shell)render()})
let nocResize
addEventListener('resize',()=>{clearTimeout(nocResize);nocResize=setTimeout(()=>{if(tab==='sala'&&shell)render()},120)})
