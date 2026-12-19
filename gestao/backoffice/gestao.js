import {createClient} from "./supabase.js"
import {iniciar,esc,marca,aviso} from "./painel.js?v=1"
const base="https://dmtcsbxfamrzszpccolz.supabase.co", publica="sb_publishable_uFkxxNyV6WCKcyAsoZ5E7w_Dj1ive6J"
// Somente o verificador transitório do link de e-mail é compartilhado entre abas.
const memoria=new Map()
const storage={
 getItem(k){return k.endsWith("-code-verifier")?localStorage.getItem(k):memoria.get(k)??null},
 setItem(k,v){if(k.endsWith("-code-verifier"))localStorage.setItem(k,v);else memoria.set(k,v)},
 removeItem(k){if(k.endsWith("-code-verifier"))localStorage.removeItem(k);else memoria.delete(k)}
}
const retorno="https://dassh.com.br/gestao/backoffice/"
const c=createClient(base,publica,{auth:{flowType:"pkce",storage,storageKey:"dassh-gestao-v2",persistSession:true,detectSessionInUrl:false,autoRefreshToken:true,experimental:{appendPkceFlowIdToRedirects:false}}})
const $=s=>document.querySelector(s),pl=c.schema("plataforma")
let email="",fator,ui,canal,intervalo,aoVivo=false,emCurso=false,outra=false,saiu=false,ultimoToque=0
async function obter(req){const {data,error}=await req;if(error)throw error;return data}
function entrada(passo=0){
 const titulo=["Acesse sua operação","Confira seu e-mail","Confirme sua identidade"][passo]
 $("#portal").innerHTML=`<div class="login"><section class="brand">${marca}
 <div class="pitch"><span class="eyebrow">CENTRAL DE OPERAÇÕES</span><h1>Da ideia<br>à <em>venda.</em></h1>
 <p>Portfólio, canais e campanhas no mesmo lugar.</p></div>
 <div class="trama" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i><i></i></div>
 <a href="/estudio/app/">Abrir o Estúdio ↗</a></section>
 <section class="acesso"><form id="acesso">
 <div class="passos">${[0,1,2].map(i=>`<i class="${i<=passo?"aceso":""}"></i>`).join("")}</div>
 <span class="eyebrow">ACESSO RESTRITO · 0${passo+1} / 03</span><h2>${titulo}</h2>
 <p>${["Entre com o e-mail cadastrado na equipe DASSH.","Enviamos um link para "+esc(email)+". Abra a mensagem mais recente neste mesmo navegador e clique em Log In. Na aba que abrir, use o aplicativo autenticador.","Use o código atual do seu aplicativo autenticador."][passo]}</p>
 ${passo===1?'<details><summary>Recebi um código numérico por e-mail</summary>':""}
 <label>${!passo?"E-mail":"Código"}<input id="valor" required ${!passo?'type="email" autocomplete="email" placeholder="nome@empresa.com"':'type="text" inputmode="numeric" pattern="[0-9]{6,10}" maxlength="10" autocomplete="one-time-code" placeholder="Código de verificação"'}></label>
 <button class="botao ouro">${["Receber link de acesso","Verificar código","Entrar na Gestão"][passo]} →</button>
 ${passo===1?'</details><a class="botao" target="_blank" rel="noopener" href="https://mail.google.com/mail/u/0/#search/newer_than%3A1d+subject%3A%28Your+sign-in+link%29">Abrir Gmail ↗</a>':""}
 <div id="erro" role="alert"></div>
 ${passo?'<button type="button" id="voltar">Usar outro e-mail</button>':""}
 <small>Autenticação em duas etapas · Base de validação</small></form></section></div>`
 if(passo)$("#voltar").onclick=()=>location.reload()
 $("#acesso").onsubmit=async e=>{
  e.preventDefault()
  const v=$("#valor").value.trim(),b=e.target.querySelector("button");b.disabled=true;$("#erro").textContent="Verificando…"
  try{
   if(!passo){email=v;localStorage.setItem("dassh-gestao-retorno",new URLSearchParams(location.search).get("aba")||"inicio")
    await obter(c.auth.signInWithOtp({email,options:{shouldCreateUser:false,emailRedirectTo:retorno}}));entrada(1)}
   else if(passo===1){
    await obter(c.auth.verifyOtp({email,token:v,type:"email"}));fator=(await obter(c.auth.mfa.listFactors())).totp.find(f=>f.status==="verified")
    if(!fator)throw Error("mfa");entrada(2)
   }else{
    await obter(c.auth.mfa.challengeAndVerify({factorId:fator.id,code:v}))
    const s=await obter(pl.rpc("sessao_iniciar",{p_navegador:"DASSH Gestão Web"}))
    if(s?.papel!=="dono")throw Error("negado")
    await abrir()
   }
  }catch(error){
   b.disabled=false
   if($("#erro"))$("#erro").textContent=error.message==="mfa"?"Esta conta precisa de um autenticador já cadastrado.":error.message==="negado"?"Painel disponível somente para o titular.":!passo?"Não foi possível enviar o código. Confira o cadastro e tente novamente em alguns minutos.":"Verificação recusada. Confira o código, a validade e o acesso à equipe."
  }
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
 if(!confirm(gerar?"Gerar uma chave por 90 dias? A chave anterior deixará de funcionar.":"Revogar o acesso do Muse agora?"))return
 const hex=b=>Array.from(b,x=>x.toString(16).padStart(2,"0")).join("")
 const token="dsh_"+hex(crypto.getRandomValues(new Uint8Array(32)))
 const resumo=hex(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(token))))
 try{
  await obter(c.from("dassh_muse_acesso").upsert({nome:"muse",resumo,expira_em:new Date(gerar?Date.now()+90*86400000:0).toISOString()}).select("nome").single())
  if(!gerar){aviso("Acesso revogado");return}
  dialog.innerHTML=`<h2>Conectar ao Muse</h2><p>Use uma vez no cartão “Dassh Gestao” em Painel de Ofertas → Conectar. Cole somente no cofre. A chave não será exibida novamente.</p><input readonly aria-label="Chave" type="password"><button class="botao ouro" id="copiar">Copiar chave</button> <button class="botao" id="ok">Fechar</button>`
  const campo=dialog.querySelector("input");campo.value=token
  $("#copiar").onclick=async()=>{try{await navigator.clipboard.writeText(campo.value);$("#copiar").textContent="Chave copiada"}catch{campo.type="text";campo.select()}}
  $("#ok").onclick=()=>dialog.close();dialog.onclose=()=>{campo.value="";dialog.replaceChildren();dialog.onclose=null}
  dialog.showModal()
 }catch{aviso("Não foi possível mudar a chave. Verifique a sessão.")}
}
async function atualizar(){
 if(saiu||document.hidden)return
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
 ui=iniciar({sair,atualizar,chave,salvar:t=>obter(c.from("dassh_muse_tarefas").upsert(t).select("item").single())})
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
 history.replaceState(null,"",url.pathname+(aba==="inicio"?"":"?aba="+encodeURIComponent(aba)))
 try {
  if(!codigo)throw Error("link")
  await obter(c.auth.exchangeCodeForSession(codigo))
  fator=(await obter(c.auth.mfa.listFactors())).totp.find(f=>f.status==="verified")
  if(!fator)throw Error("mfa")
  entrada(2)
 } catch(e) {
  entrada()
  $("#erro").textContent=e.message==="mfa"?"Esta conta precisa de autenticador cadastrado.":"O link expirou ou foi aberto em outro navegador. Solicite um novo link e use a mensagem mais recente."
 }
}
if(window.top===window.self)void iniciarLogin()
else $("#portal").textContent="Abra a Gestão em uma aba própria."
