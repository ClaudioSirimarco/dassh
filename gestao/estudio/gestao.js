import {createClient} from "./supabase.js"
import {iniciar,esc,marca,aviso} from "./painel.js?v=6"
import {ler,desenhar,faixa} from "./operacao.js?v=1"
const base="https://dmtcsbxfamrzszpccolz.supabase.co", publica="sb_publishable_uFkxxNyV6WCKcyAsoZ5E7w_Dj1ive6J"
// Somente o verificador transitório do login é compartilhado entre abas.
const memoria=new Map()
const storage={
 getItem(k){return k.endsWith("-code-verifier")?localStorage.getItem(k):memoria.get(k)??null},
 setItem(k,v){if(k.endsWith("-code-verifier"))localStorage.setItem(k,v);else memoria.set(k,v)},
 removeItem(k){if(k.endsWith("-code-verifier"))localStorage.removeItem(k);else memoria.delete(k)}
}
const retorno="https://dassh.com.br/gestao/backoffice/"
const c=createClient(base,publica,{auth:{flowType:"pkce",storage,storageKey:"dassh-gestao-v2",persistSession:true,detectSessionInUrl:false,autoRefreshToken:true,experimental:{passkey:true,appendPkceFlowIdToRedirects:false}}})
const $=s=>document.querySelector(s),pl=c.schema("plataforma")
let email="",fator,ui,canal,intervalo,aoVivo=false,emCurso=false,outra=false,saiu=false,ultimoToque=0
async function obter(req){const {data,error}=await req;if(error)throw error;return data}
const suporta=!!window.PublicKeyCredential&&window.isSecureContext
let obrigatorio=false,uid
const especial=k=>["supervisao","saude_estudio"].includes(k)
const guardar=()=>{
 const p=new URLSearchParams(location.search)
 localStorage.setItem("dassh-gestao-retorno",p.get("aba")||"inicio")
 if(especial(p.get("recurso")))localStorage.setItem("dassh-gestao-recurso",p.get("recurso"))
 else localStorage.removeItem("dassh-gestao-recurso")
}
async function validar(){
 const user=(await obter(c.auth.getUser())).user
 uid=user.id
 const pref=await obter(c.from("dassh_gestao_preferencias").select("exigir_mfa").eq("user_id",uid).maybeSingle())
 obrigatorio=!!pref?.exigir_mfa
 if(obrigatorio)return pedirFator()
 await autorizar()
}
async function pedirFator(){
 fator=(await obter(c.auth.mfa.listFactors())).totp.find(f=>f.status==="verified")
 if(!fator)throw Error("mfa")
 entrada(2)
}
async function autorizar(){
 const {data,error}=await pl.rpc("sessao_iniciar",{p_navegador:"DASSH Gestão Web"})
 if(error?.hint==="mfa")return pedirFator()
 if(error)throw error
 if(data?.papel!=="dono")throw Error("negado")
 await abrir()
}
function falha(e){
 if(e.code==="42501"||e.message==="negado")return "Acesso restrito ao titular da Gestão. Escolha a conta cadastrada."
 if(e.message==="mfa")return "O segundo fator está ativo. Verifique seu autenticador."
 if(e.code?.startsWith?.("PGRST"))return "Serviço de acesso indisponível ("+e.code+")."
 return "Não foi possível validar o acesso. Tente novamente neste navegador."
}
async function social(provedor){
 const b=$("#"+provedor)
 b.disabled=true
 $("#erro").textContent="Conectando…"
 try{
  if(provedor==="biometria"){await obter(c.auth.signInWithPasskey());await validar();return}
  guardar()
  await obter(c.auth.signInWithOAuth({provider:provedor,options:{redirectTo:retorno}}))
 }catch(e){
  b.disabled=false
  if($("#erro"))$("#erro").textContent=provedor==="biometria"&&!e.code?"Use uma chave cadastrada ou entre com sua conta e cadastre uma em Segurança.":falha(e)
 }
}
function entrada(passo=0){
 const titulo=["Entre na Gestão","Confira seu e-mail","Confirme sua identidade"][passo]
 $("#portal").innerHTML=`<div class="login"><section class="brand">${marca}
 <div class="pitch"><span class="eyebrow">CENTRAL DE OPERAÇÕES</span><h1>Da ideia<br>à <em>venda.</em></h1>
 <p>Portfólio, canais e campanhas no mesmo lugar.</p></div>
 <div class="trama" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i><i></i></div>
 <a href="/estudio/app/">Abrir o Estúdio ↗</a></section>
 <section class="acesso"><form id="acesso">
 <span class="eyebrow">DASSH · ÁREA RESTRITA</span><h2>${titulo}</h2>
 <p>${["Use sua conta vinculada à equipe.","Abra o link enviado a "+esc(email)+" neste navegador.","Informe os seis dígitos do seu autenticador."][passo]}</p>
 ${passo===0?`<button type="button" class="botao ouro" id="google">Continuar com Google</button>
 <button type="button" class="botao" id="github" hidden>Continuar com GitHub</button>
 ${suporta?'<button type="button" class="botao" id="biometria">Face ID, digital ou chave de acesso</button>':""}
 <details><summary>Usar e-mail como alternativa</summary>`:""}
 ${passo===1?'<details><summary>Recebi um código numérico</summary>':""}
 <label>${!passo?"E-mail":"Código"}<input id="valor" required ${!passo?'type="email" autocomplete="email" placeholder="nome@empresa.com"':'type="text" inputmode="numeric" pattern="[0-9]{6,10}" maxlength="10" autocomplete="one-time-code" placeholder="Código de verificação"'}></label>
 <button type="submit" class="botao ouro">${["Receber link de acesso","Verificar código","Entrar na Gestão"][passo]} →</button>
 <p><a href="/gestao/privacidade/">Privacidade</a> · <a href="/gestao/termos/">Termos</a></p>
 ${passo===2?"":"</details>"}
 <div id="erro" role="alert"></div>
 ${passo?'<button type="button" id="voltar">Voltar ao login</button>':""}
 </form></section></div>`
 if(!passo){
  for(const n of ["google","github","biometria"])if($("#"+n))$("#"+n).onclick=()=>social(n)
  const git=$("#github")
  fetch(base+"/auth/v1/settings",{headers:{apikey:publica},cache:"no-store"}).then(r=>r.json()).then(d=>{git.hidden=!d.external?.github}).catch(()=>{})
 }
 if(passo)$("#voltar").onclick=()=>location.reload()
 $("#acesso").onsubmit=async e=>{
  e.preventDefault()
  const v=$("#valor").value.trim(),b=e.target.querySelector('[type=submit]');b.disabled=true;$("#erro").textContent="Verificando…"
  try{
   if(!passo){email=v;guardar()
    await obter(c.auth.signInWithOtp({email,options:{shouldCreateUser:false,emailRedirectTo:retorno}}));entrada(1)}
   else if(passo===1){await obter(c.auth.verifyOtp({email,token:v,type:"email"}));await validar()}
   else{await obter(c.auth.mfa.challengeAndVerify({factorId:fator.id,code:v}));await autorizar()}
  }catch(error){
   b.disabled=false
   if($("#erro"))$("#erro").textContent=passo?falha(error):"Não foi possível enviar o link. Verifique o cadastro."
  }
 }
}
async function seguranca(){
 const d=$("#janela")
 d.innerHTML=`<h2>Segurança</h2><p>Use o desbloqueio do seu dispositivo para entrar na Gestão.</p>
 ${suporta?'<button class="botao" id="registrar">Cadastrar chave de acesso</button><form id="confirmarChave" hidden><p>Seu autenticador precisa confirmar este cadastro uma vez. Isso mantém sua preferência de login.</p><input required aria-label="Confirmação para cadastrar chave" placeholder="6 dígitos" inputmode="numeric" pattern="[0-9]{6}" maxlength="6" autocomplete="one-time-code"><button class="botao ouro">Confirmar cadastro</button></form>':"<p>Este navegador não oferece chaves de acesso.</p>"}
 <h3>Segundo fator · ${obrigatorio?"ativo":"opcional"}</h3>
 <p>Confirme a alteração com o seu autenticador. A preferência vale para os próximos acessos à Gestão.</p>
 <form id="mfa"><input aria-label="Código do autenticador" required inputmode="numeric" autocomplete="one-time-code" placeholder="6 dígitos" pattern="[0-9]{6}" maxlength="6">
 <button class="botao ouro">${obrigatorio?"Desativar":"Ativar"} segundo fator</button></form>
 <p id="resposta" role="status"></p><button class="botao" id="ok">Fechar</button>`
 d.showModal()
 const status=$("#resposta"),r=$("#registrar")
 $("#ok").onclick=()=>d.close()
 d.onclose=()=>{d.replaceChildren();d.onclose=null}
 if(r){
  const confirmar=$("#confirmarChave")
  const registrar=async()=>{
   try{await obter(c.auth.registerPasskey());status.textContent="Chave cadastrada."}
   catch(e){status.textContent="Cadastro cancelado ou indisponível neste dispositivo.";r.disabled=false}
  }
  r.onclick=async()=>{
   r.disabled=true
   try{
    const nivel=await obter(c.auth.mfa.getAuthenticatorAssuranceLevel())
    if(!r.isConnected)return
    if(nivel.nextLevel==="aal2"&&nivel.currentLevel!=="aal2"){
     confirmar.hidden=false;confirmar.querySelector("input").focus();return
    }
    await registrar()
   }catch{r.disabled=false;status.textContent="Não foi possível verificar a sessão."}
  }
  confirmar.onsubmit=async e=>{
   e.preventDefault()
   const campo=confirmar.querySelector("input"),b=confirmar.querySelector("button")
   b.disabled=true
   try{
    const f=(await obter(c.auth.mfa.listFactors())).totp.find(x=>x.status==="verified")
    await obter(c.auth.mfa.challengeAndVerify({factorId:f.id,code:campo.value}))
    if(!r.isConnected)return
    confirmar.hidden=true;status.textContent="";await registrar()
   }catch{status.textContent="Confira o código de cadastro e tente de novo."}
   finally{campo.value="";b.disabled=false}
  }
 }
 $("#mfa").onsubmit=async e=>{
  e.preventDefault()
  const b=e.target.querySelector("button"),code=e.target.querySelector("input").value
  b.disabled=true
  try{
   const f=(await obter(c.auth.mfa.listFactors())).totp.find(x=>x.status==="verified")
   if(!f)throw Error("mfa")
   await obter(c.auth.mfa.challengeAndVerify({factorId:f.id,code}))
   await obter(c.from("dassh_gestao_preferencias").upsert({user_id:uid,exigir_mfa:!obrigatorio}).select().single())
   obrigatorio=!obrigatorio;d.close();aviso(obrigatorio?"Segundo fator ativado":"Segundo fator desativado")
  }catch(err){b.disabled=false;status.textContent=err.message==="mfa"?"Cadastre um autenticador na conta antes de ativar esta opção.":"A preferência não mudou. Confira o código e a sessão."}
 }
}
async function sair(){
 if(saiu)return
 saiu=true;clearInterval(intervalo);$("#janela").close();$("#janela").replaceChildren();$("#portal").replaceChildren()
 if(canal)void c.removeChannel(canal)
 try{await pl.rpc("sessao_encerrar");await c.auth.signOut({scope:"local"})}finally{location.replace(location.pathname)}
}
async function chave(gerar){
 const dialog=$("#janela")
 dialog.innerHTML=`<h2>${gerar?"Conectar o Muse":"Revogar acesso"}</h2>
 <p>${gerar?"Por 90 dias, o Muse poderá consultar e atualizar suas fichas e ler o resumo da operação. Se houver uma chave anterior, ela deixará de funcionar.":"O Muse perderá acesso às consultas e aos envios por este conector. Os dados atuais serão mantidos."}</p>
 <button id="aceitar" class="botao ouro">${gerar?"Criar chave":"Confirmar revogação"}</button> <button class="botao" id="cancelar">Cancelar</button>`
 const confirmado=await new Promise(resolve=>{
  dialog.onclose=()=>{dialog.onclose=null;dialog.replaceChildren();resolve(dialog.returnValue==="sim")}
  $("#aceitar").onclick=()=>dialog.close("sim")
  $("#cancelar").onclick=()=>dialog.close("nao")
  dialog.returnValue="";dialog.showModal()
 })
 if(!confirmado||saiu)return
 const hex=b=>Array.from(b,x=>x.toString(16).padStart(2,"0")).join("")
 const token="dsh_"+hex(crypto.getRandomValues(new Uint8Array(32)))
 const resumo=hex(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(token))))
 try{
  await obter(c.from("dassh_muse_acesso").upsert({nome:"muse",resumo,expira_em:new Date(gerar?Date.now()+90*86400000:0).toISOString()}).select("nome").single())
  if(!gerar){aviso("Acesso revogado");return}
  dialog.innerHTML=`<h2>Conectar ao Muse</h2><p>Use uma vez no cartão “Dassh Gestao” em Painel de Ofertas → Conectar. Cole somente no cofre. A chave não será exibida novamente.</p><input readonly aria-label="Chave" type="password"><button class="botao ouro" id="copiar">Copiar chave</button> <button class="botao" id="revelar" aria-pressed="false">Mostrar chave</button> <button class="botao" id="ok">Fechar</button>`
  const campo=dialog.querySelector("input");campo.value=token
  $("#revelar").onclick=()=>{
   const mostrar=campo.type==="password"
   campo.type=mostrar?"text":"password"
   $("#revelar").textContent=mostrar?"Ocultar chave":"Mostrar chave"
   $("#revelar").setAttribute("aria-pressed",String(mostrar))
  }
  $("#copiar").onclick=async()=>{try{await navigator.clipboard.writeText(campo.value);$("#copiar").textContent="Chave copiada"}catch{aviso("Cópia bloqueada. Use Mostrar chave para copiar manualmente.")}}
  $("#ok").onclick=()=>dialog.close();dialog.onclose=()=>{campo.value="";dialog.replaceChildren();dialog.onclose=null}
  dialog.showModal()
 }catch{aviso("Não foi possível mudar a chave. Verifique a sessão.")}
}
async function lerOperacao(){
 try{
  const linhas=await obter(c.schema("estudio").from("espelho").select("chave,dados,atualizado_em").eq("tabela","avisos").like("chave","vigia:%"))
  if(!saiu)ui.operacao(ler(linhas))
 }catch(e){if(!saiu)ui.operacao({erro:"O banco não respondeu"+(e.code?" ("+e.code+")":""),voce:[],robo:[]})}
}
async function atualizar(){
 if(saiu||document.hidden)return
 if(!emCurso)void lerOperacao()
 if(emCurso){outra=true;return}
 emCurso=true
 try{
  const [itens,tarefas,recibos]=await Promise.all([obter(c.from("dassh_muse_itens").select("id,tipo,ficha,observado_em").order("tipo").order("origem_id")),obter(c.from("dassh_muse_tarefas").select("item,estado,nota,atualizado_em")),obter(c.from("dassh_muse_recibos").select("recebido_em,alterados,enviados").order("recebido_em",{ascending:false}).limit(1))])
  if(saiu)return
  if(!itens.length){await sair();return}
  ui.mostrar(itens,tarefas,recibos[0])
  ui.situacao(aoVivo?"Banco conectado":"Atualização a cada 30 s")
 }catch(e){if(!saiu){if(e.code==="42501"||e.code==="PGRST301"){await sair();return}ui.situacao("Sem atualização · tente novamente")}}
 finally{emCurso=false;if(outra){outra=false;void atualizar()}}
}
async function abrir(){
 ui=iniciar({sair,atualizar,chave,seguranca,plataforma,desenharOperacao:desenhar,faixaOperacao:faixa,salvar:t=>obter(c.from("dassh_muse_tarefas").upsert(t).select("item").single())})
 ui.situacao("Carregando…")
 await atualizar();if(saiu)return
 canal=c.channel("gestao-"+crypto.randomUUID())
 for(const t of ["itens","tarefas","recibos"])canal.on("postgres_changes",{event:"*",schema:"public",table:"dassh_muse_"+t},atualizar)
 canal.subscribe(s=>{if(saiu)return;aoVivo=s==="SUBSCRIBED";if(aoVivo)void atualizar();else ui.situacao("Atualização a cada 30 s")})
 intervalo=setInterval(atualizar,30000)
 document.addEventListener("visibilitychange",atualizar)
 window.addEventListener("online",atualizar)
 window.addEventListener("pagehide",()=>{document.body.replaceChildren()},{once:true})
 window.addEventListener("pageshow",e=>{if(e.persisted)location.reload()})
 window.addEventListener("pointerdown",async()=>{if(!saiu&&Date.now()-ultimoToque>120000){ultimoToque=Date.now();const {data,error}=await pl.rpc("sessao_tocar");if(!error&&!data)await sair()}})
}
async function iniciarLogin(){
 const url=new URL(location.href)
 const codigo=url.searchParams.get("code")
 if(!codigo&&!url.searchParams.has("error")&&!url.hash.includes("error=")){entrada();return}
 const aba=localStorage.getItem("dassh-gestao-retorno")||"inicio"
 localStorage.removeItem("dassh-gestao-retorno")
 const alvo=localStorage.getItem("dassh-gestao-recurso")
 localStorage.removeItem("dassh-gestao-recurso")
 if(aba==="plataforma"&&especial(alvo))recurso=alvo
 history.replaceState(null,"",url.pathname+(aba==="inicio"?"":"?aba="+encodeURIComponent(aba)+(aba==="plataforma"&&especial(alvo)?"&recurso="+alvo:"")))
 try {
  if(!codigo)throw Error("link")
  await obter(c.auth.exchangeCodeForSession(codigo))
  await validar()
 } catch(e) {
  entrada()
  $("#erro").textContent=e.message==="link"?"O acesso foi cancelado ou expirou. Escolha uma conta.":falha(e)
 }
}
const recursos={
 supervisao:["Supervisão das rotinas","","agente"],
 saude_estudio:["Coleta de métricas do Estúdio","","estudio"],
 v_agentes:["Agentes","nome,versao,situacao,visto_em","agente"],
 rotinas:["Rotinas","nome,motor,ativa,pausada_ate,canal","agente"],
 eventos:["Eventos","em,nivel,tipo,mensagem","agente"],
 servidores:["Servidores","nome,estado,regiao,provedor","agente"],
 pools:["Pools","nome,regiao","agente"],
 produtos:["Produtos","nome,codigo,ativo"],
 clientes:["Clientes","nome,tipo,estado,criado_em"],
 cobrancas:["Cobranças","valor_centavos,estado,vencimento,provedor"],
 assinaturas:["Assinaturas","estado,periodo_ate,criada_em"],
 equipe:["Equipe","nome,papel,ativo,ultimo_acesso"],
 auditoria:["Auditoria","em,acao,ator_papel,alvo_tipo"],
 site_versoes:["Publicações","tag,estado,criada_em"]
}
const inicial=new URLSearchParams(location.search).get("recurso")
let periodo=""
let recurso=especial(inicial)?inicial:"v_agentes",pagina=0,leitura=0
function formatar(k,v){
 if(v==null)return "—"
 if(typeof v==="boolean")return v?"Sim":"Não"
 if(k==="valor_centavos")return (Number(v)/100).toLocaleString("pt-BR",{style:"currency",currency:"BRL"})
 if(/^\d{4}-\d\d-\d\dT/.test(v))return new Date(v).toLocaleString("pt-BR",{timeZone:"America/Sao_Paulo"})
 return esc(v)
}
async function plataforma(el){
 const id=++leitura,[nome,campos,schema="plataforma"]=recursos[recurso],col=campos.split(",")
 if(!$("#recurso")){
  el.innerHTML=`<section class="card"><select aria-label="Área da plataforma" id="recurso">${Object.entries(recursos).map(([k,r])=>`<option value="${k}" ${recurso===k?"selected":""}>${r[0]}</option>`).join("")}</select><div id="infra" aria-live="polite"></div></section>`
  $("#recurso").onchange=e=>{recurso=e.target.value;pagina=0;plataforma(el)}
 }
 const pane=$("#infra")
 if(!pane.textContent)pane.textContent="Consultando…"
 const sort=col.find(k=>["em","criada_em","criado_em","visto_em","vencimento"].includes(k))
 try{
  if(recurso==="supervisao"){
   const rows=await obter(c.schema("agente").from("supervisao").select("verificada_em,estado,desde,prevista,ultima,ultimo_ok,pulada_em,sinal,proxima,rotinas(motor)"))
   if(id!==leitura||!pane.isConnected)return
   if(!rows.length){pane.textContent="Nenhuma avaliação disponível para esta sessão.";return}
   const nivel=x=>["erro","quarentena","sem execução","cancelada"].includes(x.estado)?0:x.estado==="ok"?2:1
   const data=v=>formatar("",v)
   const agora=Date.now(),referencia=Math.min(...rows.map(x=>Date.parse(x.verificada_em)))
   const sinal=x=>!x.sinal||agora-Date.parse(x.sinal)>300000
   rows.sort((a,b)=>nivel(a)-nivel(b)||String(a.rotinas?.motor).localeCompare(String(b.rotinas?.motor)))
   pane.innerHTML=`<h3>Supervisão das rotinas</h3>
    <p>${rows.length} rotinas · ${rows.filter(x=>!nivel(x)).length} com falha ou atraso · ${rows.filter(x=>x.estado==="ok").length} em dia</p>
    <p>Conferência em ${data(new Date(referencia).toISOString())} · Brasília · a cada 5 min</p>
    ${agora-referencia>600000?"<strong>Conferência desatualizada</strong>":""}
    <div class="tabela"><table><thead><tr><th>Rotina</th><th>Último estado</th><th>Último sucesso</th><th>Último registro de pulo</th><th>Próximo horário teórico</th><th>Sinal do agente</th></tr></thead>
    <tbody>${rows.map(x=>`<tr><td>${esc(x.rotinas?.motor||"—")}</td><td><span class="coleta-${["atraso","sem","ok"][nivel(x)]}">${esc(x.estado)}</span></td><td>${data(x.ultimo_ok)}</td><td>${data(x.pulada_em)}</td><td>${data(x.proxima)}</td><td>${sinal(x)?"Sem sinal recente · ":""}${data(x.sinal)}</td></tr>`).join("")}</tbody></table></div>
    <p>A nuvem confere os registros do agente com 15 min de tolerância. Uma pausa registrada indica a última tentativa ignorada. Serviços contínuos ficam sem horário.</p>`
   return
  }
  if(recurso==="saude_estudio"){
   const r=await obter(c.schema("estudio").rpc("saude_metricas_gestao"))
   if(id!==leitura||!pane.isConnected)return
   const canais=r?.canais||[],dataRef=new Date(r.consultado_em).getTime()
   const estado=v=>{
    if(!v)return ["Sem coleta","sem"]
    const t=Date.parse(v.length===19?v+"Z":v)
    if(!Number.isFinite(t))return ["Data inválida","sem"]
    return dataRef-t>48*3600*1000?["Desatualizada","atraso"]:["Recente","ok"]
   }
   const registros=await obter(c.schema("estudio").from("estado_youtube").select("canal_id,configurado,verificado,tentativa,resultado")).catch(()=>[])
   if(id!==leitura||!pane.isConnected)return
   const nuvem=new Map(registros.map(x=>[x.canal_id,x]))
   const resumo=x=>{
    if(!x||dataRef-Date.parse(x.verificado)>600000)return "Sem confirmação"
    if(!x.configurado)return "Sem credencial"
    const status={ok:"Concluída",parcial:"Parcial",sem_dias:"Sem dias",sem_retorno:"Sem retorno",pendente:"Pendente",executando:"Executando"}
    return (x.resultado?(Object.hasOwn(status,x.resultado)?status[x.resultado]:"Falha · "+esc(x.resultado)):"Aguardando")+ (x.tentativa?" · "+formatar("",x.tentativa):"")
   }
   const atrasados=canais.filter(x=>estado(x.snapshot)[1]!=="ok").length
   pane.innerHTML=`<h3>Métricas no Supabase</h3><p>${canais.length} canais ativos · ${atrasados} sem coleta recente (48 h).</p>
   <p>Datas registradas pela coleta. O histórico pode estar disponível no PC mesmo se a cópia na nuvem estiver atrasada.</p><div class="tabela"><table><thead><tr><th>Canal</th><th>Último snapshot</th><th>Último dia Analytics</th><th>Última coleta Data API</th><th>Dados</th><th>Coleta YouTube na nuvem</th></tr></thead>
   <tbody>${canais.map(x=>`<tr><td>${esc(x.nome)}</td><td>${esc(x.snapshot||"—")}</td><td>${esc(x.ultimo_dia||"—")}</td><td>${esc(x.ultima_coleta_data||"—")}</td><td><span class="coleta-${estado(x.snapshot)[1]}">${estado(x.snapshot)[0]}</span>${x.coleta_ok===0?" · última tentativa falhou":""}</td><td>${resumo(nuvem.get(x.id))}</td></tr>`).join("")}</tbody></table></div><p>Fonte: Estúdio / Supabase. Atualização a cada 30 segundos. Estado aqui não confirma a execução do coletor local.</p>`
   try{
    const semanas=await obter(c.schema("estudio").from("resumo_semanal").select("canal_id,fim,dias,visualizacoes,minutos,saldo_inscritos").order("fim",{ascending:false}).limit(1000))
    if(id!==leitura||!pane.isConnected||!semanas.length)return
    const datas=[...new Set(semanas.map(x=>x.fim))].slice(0,4)
    if(!datas.includes(periodo))periodo=datas[0]
    const fmt=v=>v==null?"—":Number(v).toLocaleString("pt-BR")
    const nomes=new Map(canais.map(x=>[x.id,x.nome]))
    const tabela=()=>{
     const dados=semanas.filter(x=>x.fim===periodo).sort((a,b)=>b.dias-a.dias||b.visualizacoes-a.visualizacoes)
     $("#totais").innerHTML=`<p>${dados.filter(x=>x.dias===7).length} de ${dados.length} canais com 7 dias. O traço indica dados insuficientes.</p>
     <div class="tabela"><table><thead><tr><th>Canal</th><th>Dias</th><th>Visualizações</th><th>Minutos assistidos</th><th>Saldo de inscritos</th></tr></thead>
     <tbody>${dados.map(x=>`<tr><td>${esc(nomes.get(x.canal_id)||x.canal_id)}</td><td>${fmt(x.dias)}/7</td><td>${fmt(x.visualizacoes)}</td><td>${fmt(x.minutos)}</td><td>${fmt(x.saldo_inscritos)}</td></tr>`).join("")}</tbody></table></div>`
    }
    pane.insertAdjacentHTML("beforeend",`<h3>YouTube · Resumo semanal</h3><label>Semana de sábado a sexta <select id="periodo">${datas.map(d=>`<option value="${esc(d)}" ${d===periodo?"selected":""}>Até ${esc(d.split("-").reverse().join("/"))}</option>`).join("")}</select></label><div id="totais"></div>`)
    $("#periodo").onchange=e=>{periodo=e.target.value;tabela()}
    tabela()
   }catch{if(id===leitura&&pane.isConnected)pane.insertAdjacentHTML("beforeend","<p>Resumo semanal indisponível.</p>")}
   return
  }
  const rows=await obter(c.schema(schema).from(recurso).select(campos).order(sort||col[0],{ascending:!sort,nullsFirst:false}).range(pagina*20,pagina*20+20))
  if(id!==leitura||!pane.isConnected)return
  pane.innerHTML=`<h3>${nome} · Página ${pagina+1}</h3>${rows.length?`<div class="tabela"><table><thead><tr>${col.map(k=>`<th>${k==="valor_centavos"?"Valor":k.replaceAll("_"," ")}</th>`).join("")}</tr></thead><tbody>${rows.slice(0,20).map(row=>`<tr>${col.map(k=>`<td>${formatar(k,row[k])}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`:"<p>Nenhum registro disponível.</p>"}
  <button class="botao" id="antes" ${pagina?"":"disabled"}>Anterior</button> <button class="botao" id="depois" ${rows.length>20?"":"disabled"}>Próxima</button>`
  $("#antes").onclick=()=>{pagina=Math.max(0,pagina-1);plataforma(el)}
  $("#depois").onclick=()=>{pagina++;plataforma(el)}
 }catch(e){if(id===leitura)pane.textContent="Não foi possível consultar "+nome+". "+(e.code||"Confira a conexão.")}
}
if(window.top===window.self)void iniciarLogin()
else $("#portal").textContent="Abra a Gestão em uma aba própria."
