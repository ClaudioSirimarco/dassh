import {createClient} from './supabase.js'
const base="https://dmtcsbxfamrzszpccolz.supabase.co", publica="sb_publishable_uFkxxNyV6WCKcyAsoZ5E7w_Dj1ive6J"
const mem=new Map(), store=k=>k.endsWith('-code-verifier')
const storage={getItem:k=>store(k)?sessionStorage.getItem(k):mem.get(k)??null,
 setItem:(k,v)=>store(k)?sessionStorage.setItem(k,v):mem.set(k,v),
 removeItem:k=>store(k)?sessionStorage.removeItem(k):mem.delete(k)}
const c=createClient(base,publica,{auth:{flowType:'pkce',storage,storageKey:'dassh-infra',persistSession:true,detectSessionInUrl:false,autoRefreshToken:false}})
const ag=c.schema('agente'),pl=c.schema('plataforma'),area=document.querySelector('#acoes'),status=document.querySelector('#status'),exit=document.querySelector('#sair')
const el=(tag,t)=>{const e=document.createElement(tag);e.textContent=t||'';return e}
const get=async x=>{const {data,error}=await x;if(error)throw error;return data}
function botao(t,fn){const b=el('button',t);b.type='button';b.onclick=async()=>{b.disabled=true;try{await fn()}catch{status.textContent='A operação não foi confirmada. Verifique sua autorização e atualize a leitura antes de tentar de novo.'}finally{b.disabled=false}};return b}
async function sair(){
 area.replaceChildren();exit.hidden=true
 try{await pl.rpc('sessao_encerrar');await c.auth.signOut({scope:'local'})}finally{mem.clear();location.replace('controle.html')}
}
exit.onclick=sair
function campo(form,nome,lista){
 const l=el('label',nome),v=el(lista?'select':'input');v.required=true;l.append(v);form.append(l)
 if(lista)for(const [k,t] of [['','Selecione…'],...lista])v.add(new Option(t,k))
 return v
}
const bytes64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0))
async function conferirPacote({publica,pacote:p}){
 const c=p.conteudo
 if(p.tipo!=='agente'||!/^\d{1,8}\.\d{1,8}\.\d{1,8}$/.test(p.versao)||c.formato!=='dassh-python-v1'||c.automatico!==true||
    !c.arquivos||Object.keys(c.arquivos).length>200||Object.keys(c.arquivos).length<6||
    Object.keys(c.arquivos).some(k=>!/^dassh_agente\/(?:interface\/(?:fontes\/)?)?[a-zA-Z0-9_-]+\.(py|json|html|ttf|txt)$/.test(k)||typeof c.arquivos[k]!=='string'))throw Error()
 const chave=bytes64(publica)
 const pub=await crypto.subtle.importKey('raw',chave,'Ed25519',false,['verify'])
 const dados=JSON.stringify({conteudo:c,tipo:p.tipo,versao:p.versao},(k,v)=>v&&typeof v==='object'?Object.fromEntries(Object.keys(v).sort().map(x=>[x,v[x]])):v)
 if(!await crypto.subtle.verify('Ed25519',pub,bytes64(p.assinatura),new TextEncoder().encode(dados)))throw Error()
 return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',chave)),x=>x.toString(16).padStart(2,'0')).join('')
}
function importarVersao(a,v){
 const box=el('details'),file=el('input'),msg=el('p')
 box.append(el('summary','Importar versão assinada · titular'))
 file.type='file';file.accept='.json';file.setAttribute('aria-label','Pacote assinado localmente')
 box.append(el('p','Confira a impressão digital com o assinador. A liberação vale para o canal inteiro e permite a instalação automática quando a máquina estiver livre.'),file,msg)
 file.onchange=async()=>{
  const arq=file.files[0];if(!arq)return
  file.disabled=true
  try{
   if(arq.size>12500000)throw Error()
   const doc=JSON.parse(await arq.text()),p=doc.pacote
   const hash=await conferirPacote(doc)
   if(!confirm('Confira a impressão digital no terminal do assinador.\nSHA-256: '+hash+'\n\nLiberar a versão '+p.versao+' no canal '+v.canal+' para '+a.nome+'? A instalação automática será autorizada.')){msg.textContent='Importação cancelada.';return}
   msg.textContent='Registrando a versão…'
   await get(ag.rpc('publicar_versao_assinada',{p_agente:a.id,p_canal:v.canal,p_publica:doc.publica,p_versao:p.versao,p_assinatura:p.assinatura,p_conteudo:p.conteudo}))
   msg.textContent='Versão liberada. Atualize o estado e aguarde a confirmação do agente.'
  }catch{msg.textContent='Liberação sem confirmação. Confira o arquivo, a assinatura, a versão e o acesso do titular com segundo fator.'}
  finally{file.value='';file.disabled=false}
 }
 return box
}
async function versoes(){
 document.querySelector('h1').textContent='Atualizações dos agentes'
 status.textContent='Consultando os agentes…'
 const agentes=await get(ag.from('v_agentes').select('id,nome'))
 const data=t=>t?new Date(t).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo'}):'Sem confirmação'
 const resultado={oferecido:'Pacote oferecido. Aguardando a nova versão',instalado:'Nova versão confirmada pelo agente',pendente:'Na fila',recebido:'Recebido pela máquina',expirado:'Expirado sem confirmação',verificado:'Assinatura verificada',preparado:'Pacote preparado, instalação não confirmada',sem_pacote:'Nenhum pacote disponível',recusado:'Recusado pelo agente',falha:'Falha na preparação'}
 status.textContent='Verificação automática a cada 6 horas. O agente consulta os pedidos a cada minuto enquanto conectado. A instalação prioritária exige pacote autorizado e máquina livre. O pedido expira em 30 minutos. Horários de Brasília.'
 if(!agentes.length)area.append(el('p','Nenhuma máquina disponível.'))
 for(const a of agentes){
  const f=el('form');area.append(f);f.append(el('h2',a.nome))
  const v=await get(ag.rpc('controle_versao',{p_agente:a.id}))
  f.append(el('p','Em execução · '+(v.versao||'desconhecida')+' • Canal '+v.canal+' • '+(v.online?'Online':'Sem sinal recente')),
   el('p',v.alvo?'Pacote candidato · '+v.alvo:'Sem pacote mais novo elegível no canal.'))
  f.append(el('p','Última consulta do instalador · '+data(v.supervisor)))
  if(v.pedido){
   f.append(el('p',(v.origem==='periodica'?'Verificação automática':'Pedido manual · '+v.pedido)+' · '+data(v.hora)+' · '+(resultado[v.estado]||'Não confirmado')),
    el('small','Recebimento · '+data(v.recebido)+' | Conclusão · '+data(v.concluido)),
    el('small','Próxima verificação a partir de '+data(v.proxima)))
  }
  const instalador=v.supervisor && Date.now()-Date.parse(v.supervisor)<180000
  if(!instalador)f.append(el('p','Sem consulta recente do instalador. A máquina pode estar ocupada ou sem supervisor ativo.'))
  f.append(importarVersao(a,v))
  if(!v.habilitado){f.append(el('p',!v.suporte?'Esta versão ainda não informou suporte aos pedidos remotos.':'Verifique a conexão, o modo de execução, as pausas e os pedidos em andamento.'));continue}
  const nota=campo(f,'Motivo para auditoria');nota.minLength=5;nota.maxLength=280
  const adicionar=(titulo,op)=>{
   const b=el('button',titulo);b.type='submit';b.value=op;f.append(b)
  }
  adicionar('Verificar agora','verificar')
  if(v.alvo)adicionar('Forçar preparação de '+v.alvo+' quando livre','preparar')
  if(v.alvo&&v.automatico&&instalador)adicionar('Forçar atualização para '+v.alvo+' quando livre','instalar')
  if(v.alvo&&!v.automatico)f.append(el('small','Pacote sem autorização de instalação automática.'))
  f.onsubmit=async ev=>{
   ev.preventDefault()
   const b=ev.submitter
   if(!b||b.disabled||nota.value.trim().length<5||!confirm(b.textContent+' · '+a.nome+'?'))return
   for(const x of f.querySelectorAll('button'))x.disabled=true
   try{
    await get(ag.rpc('controle_versao',{p_agente:a.id,p_operacao:b.value,p_pacote:b.value==='verificar'?null:v.pacote,p_motivo:nota.value.trim()}))
    f.append(el('p','Pedido registrado. Atualize o estado para conferir o retorno da máquina.'))
   }catch{f.append(el('p','Sem confirmação. Atualize o estado antes de repetir.'))}
  }
 }
 area.append(botao('Atualizar estado',carregar))
}
async function carregar(){
 area.replaceChildren()
 if(sessionStorage.getItem("infra-versoes")==="1")return versoes()
 const [agentes,grupos,servidores,rotinas,pausas,carteiras]=await Promise.all([
  get(ag.from('v_agentes').select('id,nome,servidor_id,pool_id,visto_em')),
  get(ag.from('v_pools').select('id,folga_ok,vivos')),
  get(ag.from('servidores').select('id,nome,estado,pool_id')),
  get(ag.from('rotinas').select('id,motor,agente_id,carteira_id').eq('ativa',true).order('motor')),
  get(ag.from('pausas').select('id,rotina_id,ate').eq('origem','backoffice').eq('escopo','rotina').eq('motivo','operador').is('removida_em',null)),
  get(ag.from('v_carteiras').select('id,nome,pool_id,dono,estado').eq('estado','ativa'))])
 const acoes=[]
 const sinais=await get(ag.from('batimentos').select('agente_id,visto_em,suporta:dados->capacidades->>meta_revalidar'))
 for(const sinal of sinais){
  const a=agentes.find(x=>x.id===sinal.agente_id)
  if(a&&sinal.suporta==='true'&&Date.now()-Date.parse(sinal.visto_em)<180000){
   acoes.push(['Meta · testar acesso sem publicar · '+a.nome,()=>ag.rpc('comando_enviar',{p_agente:a.id,p_acao:'meta.revalidar',p_parametros:{},p_origem:'backoffice'})])
  }
 }
 const meta= sessionStorage.getItem('infra-somente-meta')==='1'
 if(meta&&!acoes.length){status.textContent='Nenhum agente disponível para revalidar a Meta. Nenhum comando enviado.';return}
 if(!meta){
 for(const r of rotinas){
  const p=pausas.find(p=>p.rotina_id===r.id&&(!p.ate||Date.parse(p.ate)>Date.now()))
  if(p)acoes.push(['Retomar rotina · '+r.motor,nota=>ag.rpc('retomar',{p_pausa:p.id,p_nota:nota})])
  else acoes.push(['Pausar por 30 min · '+r.motor,nota=>ag.rpc('pausar',{p_escopo:'rotina',p_alvo:r.id,p_motivo:'operador',p_ate:new Date(Date.now()+1800000).toISOString(),p_nota:nota,p_origem:'backoffice'})])
 }
 for(const s of servidores){
  const g=grupos.find(g=>g.id===s.pool_id)
  const fixa=rotinas.some(r=>!r.carteira_id&&agentes.some(a=>a.id===r.agente_id&&a.servidor_id===s.id))
  if(s.estado==='ativo'&&g?.folga_ok&&g.vivos>1&&!fixa)acoes.push(['Drenar sem forçar · '+s.nome,m=>ag.rpc('servidor_drenar',{p_servidor:s.id,p_motivo:m,p_forcar:false})])
  if(['manutencao','drenando'].includes(s.estado))acoes.push(['Reativar servidor · '+s.nome,m=>ag.rpc('servidor_estado',{p_id:s.id,p_estado:'ativo',p_motivo:m})])
 }
 for(const k of carteiras)for(const a of agentes){
  if(a.pool_id!==k.pool_id||k.dono===a.id||!(Date.now()-Date.parse(a.visto_em)<180000))continue
  acoes.push(['Transferir '+k.nome+' para '+a.nome,m=>ag.rpc('carteira_mover',{p_carteira:k.id,p_agente:a.id,p_motivo:m})])
 }
 }
 status.textContent='Controle administrativo do Estúdio. Cada alteração exige um motivo e confirmação. A leitura do monitor pode levar até cinco minutos para refletir a mudança.'
 const f=el('form'),op=campo(f,'Operação e destino',acoes.map(([t],i)=>[String(i),t])),nota=campo(f,'Motivo para auditoria')
 nota.maxLength=280;nota.minLength=5
 f.append(el('p',meta?'Só será solicitada uma leitura da conta. Nenhum envio será liberado.':'A drenagem fica indisponível sem reserva ou com rotinas fixas. Só carteiras ativas com outro agente no mesmo grupo oferecem transferência.'))
 const b=el('button','Revisar alteração');f.append(b)
 f.onsubmit=async ev=>{
  ev.preventDefault();if(b.disabled||op.value===''||nota.value.trim().length<5)return
  const [nome,fn]=acoes[Number(op.value)]
  if(!confirm(nome+'?\nMotivo: '+nota.value.trim()+'\nConfirme o destino selecionado.'))return
  b.disabled=true
  try{await get(fn(nota.value.trim()));area.replaceChildren();status.textContent='Solicitação aceita pelo Estúdio. Confira o resultado na supervisão.'}
  catch{area.replaceChildren();status.textContent='Sem confirmação. Confira o estado antes de repetir. A autorização pode ter expirado.'}
  area.append(botao('Atualizar estado',carregar))
 }
 area.append(f,botao('Atualizar estado',carregar))
}
async function iniciar(){
 const qs=new URL(location.href).searchParams,code=qs.get('code')
 if(!code)sessionStorage.setItem('infra-versoes',qs.get('versoes')==='1'?'1':'0')
 if(!code)sessionStorage.setItem('infra-somente-meta',qs.get('meta')==='1'?'1':'0')
 history.replaceState(null,'','controle.html')
 if(!code){
  status.textContent='Confirme sua conta administrativa do Estúdio e o segundo fator para gerenciar as máquinas e rotinas.'
  area.append(botao('Entrar com Google',async()=>{
   sessionStorage.setItem('dassh-infra-volta',String(Date.now()))
   await get(c.auth.signInWithOAuth({provider:'google',options:{redirectTo:location.origin+'/gestao/backoffice/'}}))
  }));return
 }
 await get(c.auth.exchangeCodeForSession(code));exit.hidden=false
 const fator=(await get(c.auth.mfa.listFactors())).totp.find(x=>x.status==='verified')
 if(!fator){status.textContent='É necessário um autenticador verificado no Estúdio.';return}
 const f=el('form'),v=campo(f,'Código do autenticador do Estúdio')
 v.inputMode='numeric';v.autocomplete='one-time-code';v.pattern='[0-9]{6}';v.maxLength=6
 const b=el('button','Confirmar acesso');f.append(b);area.append(f);status.textContent='Confirme o segundo fator.'
 f.onsubmit=async ev=>{
  ev.preventDefault();if(b.disabled)return;b.disabled=true
  try{
   await get(c.auth.mfa.challengeAndVerify({factorId:fator.id,code:v.value}));v.value=''
   const s=await get(pl.rpc('sessao_iniciar',{p_navegador:'DASSH Back-office · infraestrutura'}))
   if(!['dono','admin'].includes(s?.papel))throw Error()
   setTimeout(sair,9*60000);await carregar()
  }catch{v.value='';status.textContent='Acesso não confirmado. Verifique o código e o papel administrativo no Estúdio.';b.disabled=false}
 }
}
iniciar().catch(()=>{status.textContent='Não foi possível validar a sessão. Volte ao Back-office e inicie uma nova autorização.'})
