const $=s=>document.querySelector(s)
export const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))
const normal=s=>String(s||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase()
const nomes={kids:"DASSH Kids",fisico:"A DOIS · Físicos",pet:"Pet Esperto",salomao:"The King Salomão",estudio:"Estúdio",adois:"A DOIS",forja:"A Forja",prontidao:"Prontidão",bolso:"Bolso Blindado",radar:"Radar IA",altar:"Altar Diário",breathe:"Breathe O Spirit",maratona:"Maratona",refugio:"Refúgio Sereno",stoic:"Stoic Fortress"}
const etapas={mineracao:"Mineração",modelagem:"Modelagem",producao:"Produção",pagina_checkout:"Página e checkout",anuncios:"Anúncios",rodando:"Rodando"}
const areas={inicio:"Visão geral",operacao:"Operação",ofertas:"Produtos",canais:"Canais",campanhas:"Campanhas",sites:"Sites e lojas",rotinas:"Rotinas",metricas:"Indicadores",referencias:"Concorrentes",tarefas:"Minha fila",plataforma:"Plataforma",integrar:"Integrações"}
const estados={pendente:"Pendente",prioridade:"Prioridade",andamento:"Em andamento",concluido:"Concluído"}
const paths={operacao:"M2 12h4l3-8 5 16 3-8h5",plataforma:"M3 3h18v7H3zM3 14h18v7H3zM6 6h2M6 17h2",inicio:"M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z",ofertas:"m3 7 9-5 9 5v10l-9 5-9-5ZM3 7l9 5 9-5M12 12v10",canais:"M3 5h18v14H3zM10 9l5 3-5 3Z",campanhas:"M3 9h5l12-5v16L8 15H3ZM8 9v6l2 6h3l-2-5",sites:"M2 12a10 10 0 1 0 20 0 10 10 0 1 0-20 0M2 12h20M12 2q-8 10 0 20 8-10 0-20",rotinas:"M20 10a8 8 0 1 0 0 5M20 4v6h-6M12 7v5l3 2",metricas:"M3 20V4M3 20h18M8 16v-3M13 16V6M18 16V9",referencias:"M16 16l5 5M3 10a7.5 7.5 0 1 0 15 0 7.5 7.5 0 1 0-15 0",tarefas:"M4 4h16v16H4ZM8 12l3 3 5-6",integrar:"M10 14l4-4M7 12l-2 2a4 4 0 0 0 6 6l3-3M17 12l2-2a4 4 0 0 0-6-6l-3 3",sair:"M10 3H4v18h6M9 12h12m-5-5 5 5-5 5"}
const icon=k=>`<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[k]}"/></svg>`
export const marca=`<div class="marca"><i>Ⅾ</i><b>DASSH<span>GESTÃO</span></b></div>`
export function aviso(t){$("#aviso").textContent=t;clearTimeout(aviso.timer);aviso.timer=setTimeout(()=>$("#aviso").textContent="",4800)}
export const data=v=>v?new Date(v).toLocaleString("pt-BR",{day:"2-digit",month:"2-digit",hour:"2-digit",minute:"2-digit",timeZone:"America/Sao_Paulo"}):"—"
function link(u,label) {
  try {const url=new URL(u); if(url.protocol==="https:"&&!url.password&&!url.username&&["pay.kiwify.com.br","dassh.com.br","www.dassh.com.br"].includes(url.hostname)) return `<a class="botao" href="${esc(url.href)}" target="_blank" rel="noopener noreferrer">${label} ↗</a>`}catch{}
  return ""
}
export function mapear(linhas,acoes){
 const aux=new Map(acoes.map(t=>[t.item,t]))
 return linhas.map(r=>{
  const a=r.ficha, t=r.tipo, [id,nome]=a
  const grupo=t==="ofertas"&&normal(a[3]).includes("concorrente")?"referencias":t
  const linha=t==="canais"?a[4]:["ofertas","sites","campanhas"].includes(t)?a[2]:""
  const status=t==="rotinas"?(a[2]?"Ligada":"Pausada"):t==="metricas"?a[2]:t==="canais"?a[5]:a[3]
  const info={ofertas:[etapas[a[4]],a[5],a[6]?"Checkout vinculado":"Sem link de checkout"],canais:[a[2],a[3],a[6]],sites:[a[4]],campanhas:[a[4],a[5],a[6],a[7]],rotinas:[a[3]],metricas:[a[3]]}[t]||[]
  return {...r,id:r.id,externo:id,nome,grupo,linha,marca:nomes[linha]||linha||areas[t],status,info:info.filter(Boolean).join(" · "),tarefa:aux.get(r.id)}
 })
}
const op=(k,label,s)=>`<option value="${esc(k)}" ${s===k?"selected":""}>${esc(label)}</option>`
export function iniciar(api){
 let linhas=[],area="inicio",linha="",etapa="",busca="",pagina=0,fila="",filtro="",recibo=null,atualizando=false,operacao=null
 const aba=new URLSearchParams(location.search).get("aba")
 if(Object.hasOwn(areas,aba)&&(aba!=="plataforma"||api.plataforma))area=aba
 const root=$("#portal"),modal=$("#janela")
 const nav=Object.keys(areas).filter(k=>k!=="plataforma"||api.plataforma).map(k=>`<button data-aba="${k}">${icon(k)}${areas[k]}</button>`)
 root.innerHTML=`<div class="layout"><aside>${marca}<nav>${nav.join("")}</nav>
 <div class="rodape"><a href="/estudio/app/" target="_blank" rel="noopener">${icon("canais")}Abrir Estúdio ↗</a><a href="/gestao/backoffice/#/talent/visao">${icon("integrar")}Back-office Talent ↗</a>
 ${api.offline?"":`<button id="seguranca">${icon("integrar")}Segurança</button><button id="sair">${icon("sair")}Encerrar sessão</button>`}</div></aside>
 <main><header><div><span class="eyebrow">DASSH / NEGÓCIOS</span><h1 id="titulo"></h1></div><div class="direita"><span id="conexao"></span><button id="atualizar" class="botao" aria-label="Atualizar">${icon("rotinas")}Atualizar</button></div></header>
 <div class="ferramentas"><label>${icon("referencias")}<input id="buscar" type="search" aria-label="Busca" placeholder="Buscar produtos, canais, marcas…"></label><select id="linha" aria-label="Linha de produto"></select><select id="etapa" aria-label="Etapa"></select><select id="fila" aria-label="Estado da tarefa"></select><button class="botao" id="limpar">Limpar</button></div>
 <div id="fonte"></div><div id="miolo"></div></main></div>`
 const itens=k=>linhas.filter(x=>x.grupo===k)
 function trocar(k){
   area=k;pagina=0;busca=linha=etapa=fila=filtro="";$("#buscar").value="";render();window.scrollTo(0,0)
 }
 const kpi=(k,t,n,legenda)=>`<button data-aba="${k}" class="card kpi"><span>${icon(k)}${t}</span><b>${esc(n)}</b><small>${esc(legenda)}</small></button>`
 function ficha(x){
   const e=x.tarefa?.estado
   return `<button class="registro" data-id="${esc(x.id)}"><i>${esc(x.nome?.slice(0,1))}</i><div><strong>${esc(x.nome)}</strong><small>${esc(x.marca)} · ${esc(x.info||areas[x.grupo])}</small></div><div class="det">${e?`<b class="tag ${e}">${esc(estados[e])}</b>`:""}<span>${esc(x.status)}</span></div><span class="seta">›</span></button>`
 }
 function geral(){
   const of=itens("ofertas"),ads=itens("campanhas"),can=itens("canais"),metric=k=>itens("metricas").find(v=>v.externo===k)?.ficha[2]??"—"
   const ck=of.filter(x=>x.ficha[6]).length,sem=of.filter(x=>["pagina_checkout","anuncios","rodando"].includes(x.ficha[4])&&!x.ficha[6])
   const pontos=linhas.filter(x=>x.tarefa?.estado!=="concluido"&&(x.tarefa?.estado==="prioridade"||/errad|problema|interrompid|sem capa|falha/i.test(x.status))).sort((a,b)=>Number(b.tarefa?.estado==="prioridade")-Number(a.tarefa?.estado==="prioridade"))
   const counts=Object.keys(etapas).map(k=>of.filter(x=>x.ficha[4]===k).length)
   const gasto=metric("gasto-meta"),teto=metric("teto-teste")
   const valor=s=>parseFloat(String(s).replace(/[^0-9,]/g,"").replace(",","."))
   const pct=valor(teto)>0?100*valor(gasto)/valor(teto):NaN
   return `${api.faixaOperacao?.(operacao)||""}<div class="kpis">${kpi("ofertas","Portfólio",of.length,ck+" com link de checkout") }${kpi("canais","Canais",can.length,can.filter(x=>x.ficha[2]==="youtube").length+" registros no YouTube")}${kpi("campanhas","Gasto Meta",gasto,"Ver campanhas e orçamento")}${kpi("metricas","Vendas",metric("vendas"),"Dados informados pelo Muse")}</div>
   <div class="dupla"><section class="card"><div class="cab"><h2>Funil de produtos</h2><button data-aba="ofertas">Ver todos ↗</button></div><p>Fichas próprias por etapa</p>
   ${Object.entries(etapas).map(([k,t],i)=>`<button class="barra" data-etapa="${k}"><span>${t}</span><progress value="${counts[i]}" max="${Math.max(1,...counts)}"></progress><b>${counts[i]}</b></button>`).join("")}</section>
   <section class="card principal"><div class="cab"><h2>Investimento</h2><button data-aba="campanhas">Campanhas ↗</button></div><p>Gasto Meta em relação ao teto do teste</p><div class="verba"><b>${esc(gasto)}</b> de ${esc(teto)}</div>
   ${Number.isFinite(pct)?`<progress max="100" value="${Math.min(pct,100)}"></progress><small>${pct.toLocaleString("pt-BR",{maximumFractionDigits:1})}% do teto utilizado</small>`:""}
   <div class="destaque">${ads.slice(0,2).map(x=>`<button data-id="${esc(x.id)}">${esc(x.nome)} <small>${esc(x.ficha[6])}</small></button>`).join("")}</div></section></div>
   <section class="card bloco"><div class="cab"><h2>Precisa de atenção</h2><button data-aba="tarefas">Minha fila ↗</button></div>
   ${sem.length?`<button class="pendencia" data-filtro="checkout">${sem.length} fichas em fase comercial sem link de checkout no painel <b>Conferir →</b></button>`:""}
   ${pontos.slice(0,6).map(ficha).join("")||"<p>Sem alertas de cadastro.</p>"}</section>`
 }
 function render(){
  $("#titulo").textContent=areas[area]
  root.querySelectorAll("nav button").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.aba===area)))
  const ls=[...new Set(linhas.map(x=>x.linha).filter(Boolean))].sort()
  $("#linha").innerHTML=op("","Todas as marcas",linha)+ls.map(l=>op(l,nomes[l]||l,linha)).join("")
  $("#etapa").innerHTML=op("","Todas as etapas",etapa)+Object.entries(etapas).map(([k,v])=>op(k,v,etapa)).join("")
  $("#fila").innerHTML=op("","Todos os estados",fila)+Object.entries(estados).map(([k,v])=>op(k,v,fila)).join("")
  $("#etapa").hidden=area!=="ofertas";$("#fila").hidden=area!=="tarefas"
  $(".ferramentas").hidden=["integrar","plataforma","operacao"].includes(area)
  $("#fonte").textContent=(api.offline?"Prévia local  ·  ": "Muse  ·  ")+(recibo?"Último envio do conector "+data(recibo.recebido_em):"Importação inicial  ·  aguardando sincronização")+"  ·  Horário de Brasília"
  const el=$("#miolo")
  if(area==="operacao"){$("#fonte").textContent=operacao?.quando?"Leitura do PC em "+data(new Date(operacao.quando).toISOString())+"  ·  A cada 10 minutos  ·  Horário de Brasília":"Leitura enviada pelo PC do Estúdio";api.desenharOperacao(el,operacao);return}
  if(area==="plataforma"){$("#fonte").textContent="Infraestrutura e operação · Somente leitura";api.plataforma(el);return}
  if(area==="integrar"){el.innerHTML=`<section class="card"><h2>Conector do Muse</h2><p>${recibo?`Último recibo em ${data(recibo.recebido_em)}. ${recibo.alterados} de ${recibo.enviados} registros aceitos.`:"Nenhum envio autenticado recebido até agora."}</p><p>Por até 90 dias, o Muse pode consultar e atualizar as seis coleções que envia à Gestão. Também pode consultar o último sinal do agente, as contagens de rotinas e eventos e a atualização do Estúdio.</p><p>As notas da equipe ficam privadas. A chave não executa comandos no computador, não dispara campanhas e não movimenta valores.</p>${api.offline?"<p>Acesse o portal autenticado para gerenciar a conexão.</p>":'<button class="botao ouro" id="gerar">Gerar chave do Muse</button> <button class="botao" id="revogar">Revogar chave</button>'}</section>`;return}
  if(area==="inicio"&&!busca&&!linha){el.innerHTML=geral();return}
  const res=linhas.filter(x=>(area==="inicio"||(area==="tarefas"?x.tarefa:x.grupo===area))&&(!linha||x.linha===linha)&&(!etapa||x.ficha[4]===etapa)&&(!fila||x.tarefa?.estado===fila)&&(!filtro||(["pagina_checkout","anuncios","rodando"].includes(x.ficha[4])&&!x.ficha[6]))&&normal([x.nome,x.marca,x.info,x.status,x.tarefa?.nota].join(" ")).includes(normal(busca)))
  pagina=Math.min(pagina,Math.max(0,Math.ceil(res.length/12)-1))
  el.innerHTML=`<section class="card bloco"><div class="cab"><h2>${filtro?"Sem link de checkout":area==="inicio"?"Resultados":areas[area]} · ${res.length}</h2><small>Selecione para gerenciar</small></div>${res.slice(pagina*12,pagina*12+12).map(ficha).join("")||"<p>Nada aqui. Abra uma ficha para adicionar à fila ou ajuste os filtros.</p>"}
  ${res.length>12?`<div class="pag"><button class="botao" id="prev" ${!pagina?"disabled":""}>Anterior</button> ${pagina+1} / ${Math.ceil(res.length/12)} <button class="botao" id="next" ${12*(pagina+1)>=res.length?"disabled":""}>Próxima</button></div>`:""}</section>`
 }
 function abrir(x){
  if(!x)return
  modal.innerHTML=`<div class="cab"><span class="eyebrow">${esc(areas[x.grupo])} / ${esc(x.externo)}</span><button id="fechar" aria-label="Fechar">✕</button></div><h2>${esc(x.nome)}</h2>
  <p>${esc(x.status)}</p><p>${esc(x.info)}</p><p>Origem · Muse em ${data(x.observado_em)}</p>
  ${x.tipo==="ofertas"?link(x.ficha[6],"Checkout")+link(x.ficha[7],"Página"):x.tipo==="sites"?link(x.ficha[4],"Ver site"):""}
  <form id="tarefa"><h3>Minha fila</h3><p>${api.offline?"Apenas nesta prévia, até fechar a página.":"A tarefa fica na Gestão. Nenhuma ação externa será executada."}</p>
  <label>Estado<select name="estado">${Object.entries(estados).map(([k,v])=>op(k,v,x.tarefa?.estado)).join("")}</select></label>
  <label>Próximo passo<textarea name="nota" maxlength="600" rows="3">${esc(x.tarefa?.nota||"")}</textarea></label>
  <button class="botao ouro">Salvar tarefa</button></form>`
  $("#fechar").onclick=()=>modal.close()
  $("#tarefa").onsubmit=async e=>{
    e.preventDefault(); const f=e.target;f.querySelector("button").disabled=true
    try{await api.salvar({item:x.id,...Object.fromEntries(new FormData(f)),atualizado_em:new Date().toISOString()});modal.close();aviso("Tarefa salva");await api.atualizar()}
    catch{aviso("Não foi possível salvar");f.querySelector("button").disabled=false}
  }
  modal.showModal()
 }
 root.onclick=async e=>{
  const b=e.target.closest("button");if(!b)return
  const d=b.dataset
  if(d.aba)trocar(d.aba)
  if(d.id)abrir(linhas.find(x=>x.id===d.id))
  if(d.etapa||d.filtro){trocar("ofertas");etapa=d.etapa||"";filtro=d.filtro||"";render()}
  if(b.id==="limpar")trocar(area)
  if(["prev","next"].includes(b.id)){pagina+=b.id==="prev"?-1:1;render();window.scrollTo(0,0)}
  if(b.id==="atualizar"&&!atualizando){atualizando=true;try{await api.atualizar()}finally{atualizando=false}}
  if(b.id==="seguranca")await api.seguranca()
  if(b.id==="sair")await api.sair()
  if(b.id==="gerar"||b.id==="revogar")await api.chave(b.id==="gerar")
 }
 for(const sel of ["buscar","linha","etapa","fila"])$("#"+sel).oninput=()=>{busca=$("#buscar").value;linha=$("#linha").value;etapa=$("#etapa").value;fila=$("#fila").value;pagina=0;render()}
 return {operacao(o){operacao=o;if(area==="operacao"||area==="inicio")render()},mostrar(itens,tarefas,r){linhas=mapear(itens,tarefas);recibo=r;render()},situacao(msg){$("#conexao").textContent=msg}}
}
