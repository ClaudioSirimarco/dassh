// Operação ao vivo: a linha de produção do Estúdio como o Vigia do PC a vê (estudio.espelho, chaves "vigia:*").
import {esc} from "./painel.js?v=5"
const LIMITE=25*60000   // o Vigia lê a cada 10 min: acima disso, o PC parou de avisar
const peso={parado:3,atencao:2,info:1,ok:0}
const nomeEstado={parado:"Parado",atencao:"Atenção",info:"Aviso leve",ok:"Funcionando"}
const redes={youtube:"YouTube",instagram:"Instagram",tiktok:"TikTok"}
const tipos={estoque:"Estoque de posts acabando",silencio:"Canais sem postar",rev:"Fila de revisão cheia",yt:"Autorização do YouTube",ig:"Acesso do Instagram"}
const plural=(n,um,varios)=>`${n} ${n===1?um:varios}`
const dia=v=>new Date(v).toLocaleString("pt-BR",{day:"2-digit",month:"2-digit",hour:"2-digit",minute:"2-digit",timeZone:"America/Sao_Paulo"})
export function idade(ms){
 const m=Math.max(0,Math.round(ms/60000))
 return m<1?"menos de 1 min":m<90?`${m} min`:m<2880?`${Math.round(m/60)} h`:`${Math.round(m/1440)} dias`
}
// Vários canais com o mesmo problema viram um cartão só.
export function agrupar(alertas){
 const grupos=new Map()
 for(const a of alertas){
  const tipo=String(a.id).split("-")[0],rede=String(a.id).match(/-(youtube|instagram|tiktok)$/)?.[1]||""
  const k=a.canal&&tipos[tipo]?`${tipo}|${rede}|${a.quem}`:a.id
  if(!grupos.has(k))grupos.set(k,{k,itens:[],tipo,rede})
  grupos.get(k).itens.push(a)
 }
 return [...grupos.values()].map(g=>{
  const pior=g.itens.reduce((x,y)=>peso[y.estado]>peso[x.estado]?y:x),um=g.itens.length===1
  return {...pior,k:g.k,itens:g.itens,canal:um?pior.canal:"",titulo:um?pior.titulo:`${tipos[g.tipo]}${g.rede?" no "+redes[g.rede]:""}`,
   detalhe:um?pior.detalhe:"",desde:g.itens.map(x=>x.desde).filter(Boolean).sort()[0]}
 }).sort((a,b)=>peso[b.estado]-peso[a.estado]||b.itens.length-a.itens.length)
}
export function ler(linhas,agora=Date.now()){
 const geral=linhas.find(x=>x.chave==="vigia:geral")
 const ids=new Set(geral?.dados?.etapas||[])
 const etapas=linhas.filter(x=>x.chave!=="vigia:geral"&&(!ids.size||ids.has(x.dados?.id))).map(x=>({...x.dados,alertas:x.dados?.alertas||[]})).sort((a,b)=>a.ordem-b.ordem)
 const quando=Date.parse(geral?.dados?.quando||"")
 const vivos=etapas.flatMap(e=>e.alertas.map(a=>({...a,etapa:e.nome}))).filter(a=>peso[a.estado]>=2)
 return {vazio:!etapas.length||!Number.isFinite(quando),quando,parou:Number.isFinite(quando)&&agora-quando>LIMITE,idade:agora-quando,etapas,
  voce:agrupar(vivos.filter(a=>a.quem!=="robo")),robo:agrupar(vivos.filter(a=>a.quem==="robo"))}
}
function atalho(a){
 try{const u=new URL(a.link);if(u.protocol==="https:"&&!u.username&&!u.password)return `<a class="botao ouro" href="${esc(u.href)}" target="_blank" rel="noopener noreferrer">${esc(a.botao||"Abrir")} ↗</a>`}catch{}
 return ""
}
const cartao=a=>`<article class="problema op-${esc(a.estado)}">
 <div class="cab"><h3>${esc(a.titulo)}</h3><span class="op-selo">${nomeEstado[a.estado]||""}</span></div>
 <small>${esc(a.etapa||"")}${a.canal?" · "+esc(a.canal):""}${a.itens?.length>1?" · "+plural(a.itens.length,"canal","canais"):""}${a.desde?" · desde "+dia(a.desde):""}</small>
 ${a.detalhe?`<p>${esc(a.detalhe)}</p>`:""}
 ${a.itens?.length>1?`<ul>${a.itens.map(x=>`<li><b>${esc(x.canal)}</b> <span>${esc(x.titulo.replace(/^[^:]+: /,""))}</span></li>`).join("")}</ul>`:""}
 ${a.acao?`<p class="fazer"><b>${a.quem==="robo"?"Se não passar":"O que fazer"}</b> ${esc(a.acao)}</p>`:""}${atalho(a)}</article>`
export const esqueleto=()=>`<div class="op-esqueleto" aria-label="Carregando a operação">${"<i></i>".repeat(5)}</div>`
function corpo(o){
 if(o.erro)return `<section class="card"><h2>Não consegui ler a operação</h2><p>${esc(o.erro)}. Use Atualizar para tentar de novo.</p></section>`
 if(o.vazio)return `<section class="card"><h2>Nenhuma leitura chegou ainda</h2><p>O Vigia roda no PC do Estúdio e envia uma leitura a cada 10 minutos. Se esta mensagem continuar depois disso, confira se o PC está ligado e se o DASSH Agente está aberto na bandeja do Windows.</p></section>`
 const n=o.voce.length
 return `${o.parou?`<section class="op-sinal" role="alert"><h2>O PC não dá sinal há <span data-idade></span></h2><p>O que aparece abaixo é a última leitura, de ${dia(o.quando)}. Nada está confirmado até o PC voltar. Confira se ele está ligado, com internet, e se o DASSH Agente está aberto.</p></section>`:""}
 <ol class="linha-op${o.parou?" antiga":""}">${o.etapas.map((e,i)=>`<li class="op-${esc(e.estado)}"><button data-op="${esc(e.id)}"><small>${i+1}</small><b>${esc(e.nome)}</b><span class="op-selo">${o.parou?"Sem confirmação":nomeEstado[e.estado]||""}</span><small>${esc(e.resumo)}</small></button></li>`).join("")}</ol>
 <section class="op-bloco"><h2>${n?`Precisa de você agora · ${n}`:"Nada depende de você agora"}</h2>${n?`<div class="problemas">${o.voce.map(cartao).join("")}</div>`:`<p>${o.parou?"Era assim na última leitura.":"As etapas estão andando sozinhas."}</p>`}</section>
 ${o.robo.length?`<details class="card op-bloco" data-det="robo"><summary>O robô está resolvendo · ${o.robo.length}</summary><div class="problemas">${o.robo.map(cartao).join("")}</div></details>`:""}
 <section class="op-bloco"><h2>Etapa por etapa</h2>${o.etapas.map((e,i)=>`<details class="card etapa-op" id="op-${esc(e.id)}" data-det="${esc(e.id)}"><summary><b>${i+1}. ${esc(e.nome)}</b><span>${esc(e.resumo)}</span><span class="op-selo op-${esc(o.parou?"info":e.estado)}">${o.parou?"Sem confirmação":nomeEstado[e.estado]||""}</span></summary>
  <p>${esc(e.papel)}</p>${e.alertas.length?`<div class="problemas">${agrupar(e.alertas).map(cartao).join("")}</div>${e.total>e.alertas.length?`<p>E mais ${e.total-e.alertas.length} avisos mais leves.</p>`:""}`:"<p>Nenhum problema nesta etapa.</p>"}</details>`).join("")}</section>`
}
// Só mexe na tela quando algo mudou; o que estava aberto continua aberto.
export function desenhar(el,o){
 const html=o?corpo(o):esqueleto()
 if(el._op!==html||!el.firstElementChild?.closest("[data-operacao]")){
  const abertos=new Set([...el.querySelectorAll("details[open]")].map(d=>d.dataset.det))
  el.innerHTML=`<div data-operacao>${html}</div>`;el._op=html
  el.querySelectorAll("details").forEach(d=>{if(abertos.has(d.dataset.det))d.open=true})
  el.querySelectorAll("[data-op]").forEach(b=>b.onclick=()=>{const d=el.querySelector("#op-"+CSS.escape(b.dataset.op));d.open=true;d.scrollIntoView({behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth",block:"start"})})
 }
 const t=el.querySelector("[data-idade]");if(t)t.textContent=idade(o.idade)
}
export function faixa(o){
 if(!o||o.erro||o.vazio)return ""
 const n=o.voce.length,p=o.voce.filter(a=>a.estado==="parado").length
 const [c,t,d]=o.parou?["parado","O PC do Estúdio parou de dar sinal",`Última leitura em ${dia(o.quando)}`]
  :n?[p?"parado":"atencao",`${plural(n,"problema precisa","problemas precisam")} de você`,o.voce.slice(0,2).map(a=>a.titulo).join(" · ")]
  :["ok","A operação está andando sozinha",o.robo.length?`${plural(o.robo.length,"aviso","avisos")} que o robô está resolvendo`:"Nenhum problema nas etapas"]
 return `<button data-aba="operacao" class="faixa-op op-${c}"><span><b>${esc(t)}</b><small>${esc(d)}</small></span><span>Ver operação →</span></button>`
}
