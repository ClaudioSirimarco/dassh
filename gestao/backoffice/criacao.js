// Catálogo de mídia: a equipe busca, cria, testa e aprova vozes, estilos de vídeo, legendas e pacotes prontos. O que é aprovado vai sozinho para os agentes e, quando
// eles confirmam, aparece no Estúdio. Quem decide de verdade é o banco (agente.catalogo_*): esta tela só pede e mostra o motivo.
const HF='https://huggingface.co/'
export const ESTADOS={candidata:'Aguardando teste',em_teste:'Em teste',aprovada:'No ar',suspensa:'Fora do ar',retirada:'Retirado'}
const MOTORES={edge:'Voz da Microsoft, pela internet',piper:'Roda no agente, sem internet',kokoro:'Roda no agente, sem internet',interno:'Feito pela Fábrica'}
const TIPOS=[['voz','Vozes'],['video','Estilos de vídeo'],['legenda','Legendas'],['pacote','Pacotes prontos']]
// montagens que a Fábrica sabe fazer (estilos.py: LAYOUTS). `segunda` = tem uma segunda imagem que toca o vídeo inteiro
export const MONTAGENS={vivo:{nome:'Filmagem em tela cheia',para:'curto'},foto:{nome:'Fotos com movimento',para:'curto'},dividido:{nome:'Tela dividida: assunto em cima, cena contínua embaixo',para:'curto',segunda:1},
 reacao:{nome:'Tela dividida: assunto em cima, pessoa reagindo embaixo',para:'curto',segunda:1},moldura:{nome:'Título fixo e cenas numa moldura',para:'curto'},texto:{nome:'Texto grande sobre fundo em movimento',para:'curto',segunda:1},
 longo_fotos:{nome:'Vídeo longo: fotos com título',para:'longo'},longo_filmagem:{nome:'Vídeo longo: documentário com filmagem',para:'longo'},longo_topicos:{nome:'Vídeo longo: aula com tópicos ao lado',para:'longo'}}
const FALAS=[['','Padrão do canal'],['calma','Oração e meditação'],['historia','Histórias e ensino'],['dicas','Dicas e notícias'],['animada','Humor e entretenimento']]
const NOSSO='https://dmtcsbxfamrzszpccolz.supabase.co/storage/v1/object/public/catalogo/',TIPOS_VIDEO={'video/mp4':'mp4','video/quicktime':'mov','video/webm':'webm'}
/** "https://pixabay.com/videos/homem-pensando-82130/" → "pixabay:82130" */
export const doPixabay=t=>{const m=String(t).trim().match(/^https:\/\/pixabay\.com\/(?:[a-z-]+\/)?videos\/(?:[^/?#]*-)?(\d{1,10})\/?(?:[?#].*)?$/);return m?'pixabay:'+m[1]:null}
export const lista=t=>String(t||'').split(',').map(x=>x.trim()).filter(Boolean)
const mao=async b=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),x=>x.toString(16).padStart(2,'0')).join('')

/** O que a licença declarada permite: 'livre', 'credito', 'proibida' ou 'conferir'. Na dúvida, conferir. */
export function lerLicenca(marcas=[]){
 const l=(marcas.find(t=>t.startsWith('license:'))||'').slice(8)
 if(/-nc|-nd|noncommercial|research/.test(l))return{l,uso:'proibida'}
 if(/^cc-by(-sa)?-\d/.test(l))return{l,uso:'credito'}
 if(/^(mit|apache-2\.0|cc0-1\.0|bsd[\w-]*|unlicense)$/.test(l))return{l,uso:'livre'}
 return{l,uso:'conferir'}
}
/** Pares modelo + configuração de um repositório, só com arquivo conferível (sha256). */
export function pares(arvore,filtro=/pt[_-]br/i){
 const por=new Map(arvore.filter(x=>x.type==='file').map(x=>[x.path,x])),v=[]
 for(const [k,m] of por)if(k.endsWith('.onnx')&&m.lfs?.oid&&por.has(k+'.json'))v.push({modelo:m,config:por.get(k+'.json')})
 const br=v.filter(x=>filtro.test(x.modelo.path))
 return br.length?br:v
}
const mega=b=>b?Math.round(b/1e6)+' MB':'—'

export function telaCriacao({ag,envio,area,status,el,get}){
 const raiz=el('div');raiz.className='cr-lista';area.append(raiz)
 if(!document.querySelector('link[data-criacao]')){const l=el('link');l.rel='stylesheet';l.href='criacao.css?v=2';l.dataset.criacao=1;document.head.append(l)}
 let tipo='voz',mostra='todas',itens=[],testes=[],usos=new Map(),amostras=new Map(),nos=new Map(),abertos=new Map(),carregou=false
 const vivo=()=>raiz.isConnected
 const h=(tag,p={},...f)=>{const e=el(tag);for(const [k,v] of Object.entries(p)){if(k==='class')e.className=v;else if(k in e&&k!=='list')e[k]=v;else e.setAttribute(k,v)}e.append(...f.filter(x=>x!=null&&x!==false));return e}
 const dizer=(t,erro)=>{status.textContent=t;status.classList.toggle('cr-erro',!!erro)}
 const acao=(t,fn,principal)=>{const b=h('button',{type:'button',class:principal?'cr-ok':''},t);b.onclick=async()=>{b.disabled=true;try{await fn()}catch(e){dizer(e.message||'Não foi confirmado. Atualize e tente de novo.',true)}finally{b.disabled=false}};return b}

 const barra=h('div',{class:'cr-barra'}),quadro=h('div',{class:'cr-lista'}),busca=h('div',{class:'cr-lista'})
 raiz.append(barra,busca,quadro)
 for(let i=0;i<4;i++)quadro.append(h('div',{class:'cr-osso'}))

 function desenharBarra(){
  const n=e=>itens.filter(x=>x.tipo===tipo&&(e==='todas'?x.estado!=='retirada':x.estado===e)).length
  barra.replaceChildren(
   h('div',{class:'cr-filtros',role:'group','aria-label':'Tipo'},...TIPOS.map(([k,t])=>{const b=h('button',{type:'button'},t);b.setAttribute('aria-pressed',tipo===k);b.onclick=()=>{tipo=k;busca.replaceChildren();desenhar()};return b})),
   h('div',{class:'cr-filtros',role:'group','aria-label':'Situação'},...[['todas','Todas'],['em_teste','Em teste'],['aprovada','No ar']].map(([k,t])=>{const b=h('button',{type:'button'},t+' · '+n(k));b.setAttribute('aria-pressed',mostra===k);b.onclick=()=>{mostra=k;desenhar()};return b})),
   h('div',{class:'cr-acoes'},tipo==='voz'?acao('Buscar vozes na internet',()=>abrirBusca(),true):null,
    tipo==='video'?acao('Criar estilo',async()=>criar(formEstilo),true):null,tipo==='pacote'?acao('Criar pacote',async()=>criar(formPacote),true):null,
    itens.some(x=>x.tipo===tipo&&x.estado==='candidata')?acao('Enviar todos para teste',async()=>{
     const v=itens.filter(x=>x.tipo===tipo&&x.estado==='candidata');for(const it of v)await get(ag.rpc('catalogo_mudar',{p_codigo:it.codigo,p_revisao:it.revisao,p_estado:'em_teste',p_nota:null}))
     await carregar();dizer(v.length===1?v[0].nome+' foi para teste.':v.length+' itens foram para teste.')}):null))
 }
 async function carregar(){
  const [a,b,c,d]=await Promise.all([
   get(ag.from('catalogo').select('codigo,tipo,nome,descricao,motor,definicao,arquivos,licenca,licenca_url,comercial,atribuicao,uso,reserva,estado,versao,revisao,nota').order('codigo')),
   get(ag.from('catalogo_agentes').select('agente_id,codigo,versao,estado,relatorio,em')),
   get(ag.rpc('catalogo_uso')),get(ag.from('catalogo_amostras').select('codigo,versao'))])
  if(!vivo())return
  itens=a;testes=b;usos=new Map(c.map(x=>[x.codigo,Number(x.canais)]));amostras=new Map(d.map(x=>[x.codigo,x.versao]))
  carregou=true;desenhar()
 }
 function desenhar(){
  desenharBarra()
  const vis=itens.filter(x=>x.tipo===tipo&&(mostra==='todas'?x.estado!=='retirada':x.estado===mostra)),quer=[]
  for(const it of vis){
   const t=testes.filter(x=>x.codigo===it.codigo&&x.versao===it.versao),sig=JSON.stringify([it,t,usos.get(it.codigo),amostras.get(it.codigo)])
   let no=nos.get(it.codigo)
   if(!no||(no.dataset.sig!==sig&&!abertos.has(it.codigo))){no=cartao(it,t);no.dataset.sig=sig;nos.set(it.codigo,no)}   // formulário aberto não é redesenhado
   quer.push(no)
  }
  if(!quer.length)quer.push(h('p',{},carregou?'Nada aqui com este filtro.':''))
  if(quer.length!==quadro.children.length||quer.some((n,i)=>quadro.children[i]!==n))quadro.replaceChildren(...quer)
 }
 async function salvar(it,muda){return trocar(await get(ag.rpc('catalogo_salvar',{p_item:{codigo:it.codigo,revisao:it.revisao,...muda}})))}
 async function mudar(it,estado,nota){return trocar(await get(ag.rpc('catalogo_mudar',{p_codigo:it.codigo,p_revisao:it.revisao,p_estado:estado,p_nota:nota||null})))}
 function trocar(n){itens=itens.some(x=>x.codigo===n.codigo)?itens.map(x=>x.codigo===n.codigo?n:x):[...itens,n];abertos.delete(n.codigo);desenhar();carregar().catch(()=>{});return n}

 function cartao(it,t){
  const pronta=t.filter(x=>x.estado==='pronta'),falhou=t.filter(x=>x.estado==='falhou'),cl=t.map(x=>x.relatorio?.clareza).find(Boolean),n=usos.get(it.codigo)||0
  const c=h('article',{class:'cr-item'}),acoes=h('div',{class:'cr-acoes'}),extra=h('div',{})
  const selo=h('span',{class:'cr-selo'},ESTADOS[it.estado]+(it.estado==='aprovada'?(it.uso==='assinantes'?' para assinantes':' só na DASSH'):''));selo.dataset.e=it.estado
  const lic=h('dd',{},it.licenca||'Não informada')
  if(it.licenca_url){const a=h('a',{href:it.licenca_url,target:'_blank',rel:'noopener noreferrer'},'ver');lic.append(' · ',a)}
  c.append(h('div',{class:'cr-cab'},h('h2',{},it.nome,h('small',{},it.codigo+' · v'+it.versao)),selo,h('p',{},it.descricao||MOTORES[it.motor])),
   h('dl',{class:'cr-fatos'},
    h('div',{},h('dt',{},it.tipo==='pacote'?'O que leva':'Como funciona'),h('dd',{},it.tipo==='video'?MONTAGENS[it.definicao.layout]?.nome||'Montagem desconhecida':it.tipo==='pacote'?leva(it):MOTORES[it.motor])),
    it.tipo==='video'&&MONTAGENS[it.definicao.layout]?.segunda&&h('div',{},h('dt',{},'Segunda imagem'),h('dd',{},segunda(it))),
    it.tipo==='pacote'&&h('div',{},h('dt',{},'Sugerido para'),h('dd',{},(it.definicao.palavras||[]).join(', ')||'Nenhum assunto')),
    h('div',{},h('dt',{},'Licença'),lic),
    h('div',{},h('dt',{},'Uso comercial'),h('dd',{},it.comercial?'Confirmado pela equipe':'Não confirmado')),
    h('div',{},h('dt',{},'Agentes com o item'),h('dd',{},pronta.length?pronta.map(x=>x.agente_id).join(', '):'Nenhum ainda')),
    it.tipo==='voz'&&h('div',{},h('dt',{},'Clareza da fala'),h('dd',{},cl?Math.round(cl*100)+'%':'Sem medição')),
    h('div',{},h('dt',{},'Em uso'),h('dd',{},n===1?'1 canal':n+' canais'))))
  for(const f of falhou)c.append(h('p',{class:'cr-erro'},f.agente_id+': '+(f.relatorio?.motivo||'falhou no teste')))
  for(const f of t.filter(x=>x.estado==='baixando'))c.append(h('p',{},f.agente_id+' está preparando. '+(f.relatorio?.motivo||'')))
  if(it.estado==='em_teste'&&!t.length)c.append(h('p',{},'Esperando o agente. Ele consulta a cada minuto e testa quando o computador está livre.'))
  if(it.nota&&['suspensa','retirada'].includes(it.estado))c.append(h('p',{},'Motivo: '+it.nota))
  if(it.tipo==='video'&&amostras.get(it.codigo)===it.versao)acoes.append(acao('Ver prévia',async()=>{
   if(extra.querySelector('video'))return extra.replaceChildren()
   const x=await get(ag.from('catalogo_amostras').select('b64').eq('codigo',it.codigo).single())
   const v=h('video',{controls:true,muted:true,loop:true,playsInline:true,class:'cr-previa'+(it.definicao.para==='longo'?' deitado':''),src:'data:video/mp4;base64,'+x.b64});extra.replaceChildren(v);await v.play().catch(()=>{})
  }))
  if(it.tipo==='voz'&&amostras.get(it.codigo)===it.versao)acoes.append(acao('Ouvir amostra',async()=>{
   const x=await get(ag.from('catalogo_amostras').select('b64').eq('codigo',it.codigo).single())
   const au=h('audio',{controls:true,src:'data:audio/mpeg;base64,'+x.b64});extra.replaceChildren(au);await au.play().catch(()=>{})
  }))
  const pode=it.estado==='em_teste'&&pronta.length&&(!['voz','video'].includes(it.tipo)||amostras.get(it.codigo)===it.versao)
  if(it.estado==='candidata')acoes.append(acao('Enviar para teste',async()=>{await mudar(it,'em_teste');dizer(it.nome+' foi para teste.')},true))
  if(pode)acoes.append(acao('Aprovar',()=>aprovar(it,extra),true))
  if(it.estado==='em_teste')acoes.append(acao('Tirar do teste',()=>mudar(it,'candidata')))
  if(it.estado==='aprovada')acoes.append(
   acao(it.uso==='assinantes'?'Deixar só na DASSH':'Liberar para assinantes',async()=>{
    if(it.uso!=='assinantes'&&!it.comercial){dizer('Antes, confirme na licença que o uso comercial é permitido.',true);return licenca(it,extra)}
    await salvar(it,{uso:it.uso==='assinantes'?'interno':'assinantes'});dizer(it.uso==='assinantes'?it.nome+' saiu da oferta aos assinantes.':it.nome+' liberada para assinantes.')}),
   acao('Suspender',()=>motivo(it,extra,'suspensa','Suspender',n)))
  if(it.estado==='suspensa')acoes.append(acao('Voltar ao ar',()=>mudar(it,'aprovada'),true),acao('Testar de novo',()=>mudar(it,'em_teste')))
  if(['video','pacote'].includes(it.tipo)&&['candidata','em_teste','suspensa'].includes(it.estado))acoes.append(acao('Editar',async()=>(it.tipo==='video'?formEstilo:formPacote)(it,extra)))
  acoes.append(acao('Licença e reserva',()=>licenca(it,extra)))
  if(['candidata','em_teste','suspensa'].includes(it.estado))acoes.append(acao('Retirar',()=>motivo(it,extra,'retirada','Retirar',n)))
  c.append(acoes,extra);return c
 }
 const campo=(t,v,p={})=>{const i=h('input',{value:v||'',...p});return[h('label',{},t,i),i]}
 function fechar(it,extra){abertos.delete(it.codigo);extra.replaceChildren()}
 function formulario(it,extra,filhos,botao,enviar){
  abertos.set(it.codigo,1)
  const f=h('form',{},...filhos),b=h('button',{type:'submit',class:'cr-ok'},botao);f.append(h('div',{class:'cr-acoes'},b,acao('Cancelar',async()=>fechar(it,extra))))
  f.onsubmit=async e=>{e.preventDefault();if(b.disabled)return;b.disabled=true;try{await enviar()}catch(x){dizer(x.message||'Não foi confirmado.',true)}finally{b.disabled=false}}
  extra.replaceChildren(f);f.querySelector('input:not([type=radio]),select')?.focus()
 }
 function motivo(it,extra,estado,rotulo,n){
  const [l,i]=campo('Motivo',it.nota,{required:true,minLength:5,maxLength:280})
  formulario(it,extra,[n?h('p',{},(n===1?'1 canal usa':n+' canais usam')+' este item. Os próximos vídeos saem com a reserva'+(it.reserva?' '+it.reserva:' ou o padrão do canal')+'.'):null,l].filter(Boolean),rotulo,async()=>{await mudar(it,estado,i.value.trim());dizer(it.nome+': '+ESTADOS[estado].toLowerCase()+'.')})
 }
 function licenca(it,extra){
  const [a,ia]=campo('Licença',it.licenca,{required:true,maxLength:160}),[b,ib]=campo('Endereço da licença',it.licenca_url,{type:'url',pattern:'https://.*'}),[c,ic]=campo('Crédito que vai na descrição do vídeo, se a licença exigir',it.atribuicao,{maxLength:200})
  const m=h('input',{type:'checkbox',checked:it.comercial}),r=h('select',{});r.add(new Option('Padrão do canal',''))
  for(const x of itens.filter(x=>x.tipo===it.tipo&&x.codigo!==it.codigo&&x.estado!=='retirada'))r.add(new Option(x.nome+' · '+x.codigo,x.codigo));r.value=it.reserva||''
  formulario(it,extra,[a,b,c,h('label',{},'Se sair do ar, usar',r),h('label',{class:'cr-marca'},m,'Li a licença e ela permite uso comercial.')],'Salvar',async()=>{
   const muda={licenca:ia.value.trim(),licenca_url:ib.value.trim(),atribuicao:ic.value.trim(),reserva:r.value,comercial:m.checked}
   if(!m.checked&&it.uso==='assinantes')muda.uso='interno'
   await salvar(it,muda);dizer('Licença de '+it.nome+' salva.')})
 }
 function aprovar(it,extra){
  const s=h('select',{},new Option('Só os canais da DASSH','interno'));if(it.comercial)s.add(new Option('Todos os assinantes','assinantes'));s.value=it.comercial?'assinantes':'interno'
  formulario(it,extra,[h('p',{},it.comercial?'Depois de aprovado, o item vai para os agentes e aparece no Estúdio quando eles confirmarem.':'O uso comercial ainda não foi confirmado, por isso só dá para liberar nos canais da DASSH.'),h('label',{},'Quem pode usar',s)],'Aprovar',async()=>{
   const x=s.value!==it.uso?await salvar(it,{uso:s.value}):it
   await mudar(x,'aprovada');dizer(it.nome+': aprovado.')})
 }

 // ------------------------------------------------------------ estilos e pacotes criados pela equipe
 const nome=c=>itens.find(x=>x.codigo===c)?.nome||c
 const segunda=it=>it.arquivos.length?'Vídeo enviado pela equipe':it.definicao.clipes?.length?it.definicao.clipes.length+(it.definicao.clipes.length===1?' vídeo escolhido':' vídeos escolhidos')+' no Pixabay':(it.definicao.buscar||[]).join(', ')
 const leva=it=>{const e=it.definicao.escolhas||{};return[e.video&&nome(e.video.codigo),e.legenda&&nome(e.legenda.codigo),FALAS.find(f=>f[0]&&f[0]===e.voz?.ajustes?.estilo)?.[1]].filter(Boolean).join(' · ')||'Nada escolhido'}
 const NOVO={codigo:null,nome:'',descricao:'',definicao:{},arquivos:[]}
 function criar(form){if(busca.firstChild)return busca.replaceChildren();const c=h('article',{class:'cr-item'}),x=h('div',{});c.append(x);busca.replaceChildren(c);form(NOVO,x)}
 const escolha=(t,ops,v)=>{const s=h('select',{},...ops.map(([k,n])=>new Option(n,k)));s.value=v??ops[0][0];return[h('label',{},t,s),s]}
 async function gravar(it,muda){
  let n=await get(ag.rpc('catalogo_salvar',{p_item:it.codigo?{codigo:it.codigo,revisao:it.revisao,...muda}:{motor:'interno',uso:'assinantes',comercial:true,...muda}}))
  if(n.estado==='candidata')n=await get(ag.rpc('catalogo_mudar',{p_codigo:n.codigo,p_revisao:n.revisao,p_estado:'em_teste',p_nota:null}))
  busca.replaceChildren();trocar(n);dizer(n.nome+' ('+n.codigo+') foi para teste.')
 }
 function formEstilo(it,extra){
  const d=it.definicao,[a,ia]=campo('Nome para o assinante',it.nome,{required:true,minLength:2,maxLength:60}),[b,ib]=campo('Descrição curta',it.descricao,{maxLength:200})
  const [m,im]=escolha('Montagem',Object.entries(MONTAGENS).map(([k,v])=>[k,v.nome]),d.layout||'dividido')
  const [o,io]=escolha('De onde vem a segunda imagem',[['buscar','Buscar cenas por assunto'],['clipes','Vídeos escolhidos no Pixabay'],['envio','Enviar um vídeo nosso']],it.arquivos.length?'envio':d.clipes?'clipes':'buscar')
  const [q,iq]=campo('Assuntos em inglês, separados por vírgula',(d.buscar||[]).join(', '),{maxLength:300,placeholder:'pottery wheel hand, rain window'})
  const [p,ip]=campo('Endereços das páginas, separados por vírgula',(d.clipes||[]).map(x=>'https://pixabay.com/videos/id-'+x.split(':')[1]+'/').join(', '),{maxLength:1500,placeholder:'https://pixabay.com/videos/…'})
  const ig=h('input',{type:'file',accept:Object.keys(TIPOS_VIDEO).join(',')}),g=h('label',{},'Vídeo (até 50 MB)'+(it.arquivos.length?'. Sem escolher outro, vale o atual':''),ig)
  const ic=h('input',{type:'checkbox'}),c=h('label',{class:'cr-marca'},ic,'O vídeo é nosso ou temos direito de uso comercial, e quem aparece nele autorizou.')
  const ver=()=>{const s=!!MONTAGENS[im.value].segunda;o.hidden=!s;q.hidden=!s||io.value!=='buscar';p.hidden=!s||io.value!=='clipes';g.hidden=c.hidden=!s||io.value!=='envio'};im.onchange=io.onchange=ver;ver()
  formulario(it,extra,[a,b,m,o,q,p,g,c],it.codigo?'Salvar e testar':'Criar e testar',async()=>{
   const L=MONTAGENS[im.value],def={layout:im.value,para:L.para},muda={tipo:'video',nome:ia.value.trim(),descricao:ib.value.trim(),definicao:def,arquivos:[],licenca:'Montagem da DASSH; cenas do Pixabay (uso comercial permitido)',licenca_url:'https://pixabay.com/service/license-summary/'}
   if(L.segunda&&io.value==='buscar'){def.buscar=lista(iq.value).slice(0,8);if(!def.buscar.length||def.buscar.some(x=>!/^[a-z][a-z ]{2,59}$/i.test(x)))throw Error('Escreva os assuntos em inglês, só com letras, separados por vírgula.')}
   if(L.segunda&&io.value==='clipes'){const x=lista(ip.value).map(doPixabay);if(!x.length||x.includes(null))throw Error('Cole o endereço da página de cada vídeo do Pixabay, separados por vírgula.');def.clipes=[...new Set(x)].slice(0,20)}
   if(L.segunda&&io.value==='envio'){
    const f=ig.files[0];Object.assign(muda,{licenca:'Material próprio da DASSH',licenca_url:''})
    if(!f&&it.arquivos.length)muda.arquivos=it.arquivos
    else{
     if(!f)throw Error('Escolha o vídeo que vai aparecer na segunda imagem.')
     const ext=TIPOS_VIDEO[f.type];if(!ext)throw Error('Envie um vídeo MP4, MOV ou WebM.');if(f.size>52428800)throw Error('O vídeo passa de 50 MB. Envie um trecho menor.')
     if(!ic.checked)throw Error('Confirme que temos direito de usar este vídeo.')
     dizer('Enviando o vídeo…');const sha=await mao(await f.arrayBuffer()),arq=sha+'.'+ext,{error}=await envio.upload(arq,f,{contentType:f.type,upsert:false,cacheControl:'31536000'})
     if(error&&!/exist|duplicate/i.test(error.message||''))throw Error('O envio não terminou: '+(error.message||'tente de novo')+'.')
     muda.arquivos=[{nome:arq,url:NOSSO+arq,sha256:sha,bytes:f.size}]
    }
   }
   await gravar(it,muda)})
 }
 function formPacote(it,extra){
  const d=it.definicao,e=d.escolhas||{},de=(t,p)=>[['','Padrão do canal'],...itens.filter(x=>x.tipo===t&&x.estado!=='retirada'&&(!p||x.definicao.para===p)).map(x=>[x.codigo,x.nome])]
  const [a,ia]=campo('Nome para o assinante',it.nome,{required:true,minLength:2,maxLength:60}),[b,ib]=campo('Descrição curta',it.descricao,{maxLength:200}),[w,iw]=campo('Assuntos que combinam, separados por vírgula',(d.palavras||[]).join(', '),{maxLength:500,placeholder:'receita, cozinha, culinária'})
  const [v,iv]=escolha('Estilo do vídeo curto',de('video','curto'),e.video?.codigo||''),[l,il]=escolha('Legenda',de('legenda'),e.legenda?.codigo||''),[f,jf]=escolha('Jeito de falar',FALAS,e.voz?.ajustes?.estilo||'')
  const [c,ic]=escolha('Troca de imagens',[['','Padrão do canal'],['calmo','Calma'],['normal','Equilibrada'],['rapido','Rápida']],e.ritmo?.corte||''),[u,iu]=escolha('Duração do vídeo curto',[['','Padrão do canal'],['20','20 a 30 segundos'],['40','30 a 45 segundos'],['60','45 a 60 segundos']],String(e.ritmo?.duracao||''))
  const [g,ig]=escolha('Estilo do vídeo longo',de('video','longo'),e.longo?.codigo||''),[k,ik]=escolha('Duração do vídeo longo',[['','Padrão do canal'],['4','3 a 4 minutos'],['6','5 a 7 minutos'],['9','8 a 10 minutos']],String(e.ritmo?.longo_min||''))
  formulario(it,extra,[a,b,w,v,l,f,c,u,g,k],it.codigo?'Salvar e testar':'Criar e testar',async()=>{
   const es={},r={};if(iv.value)es.video={codigo:iv.value};if(il.value)es.legenda={codigo:il.value};if(jf.value)es.voz={ajustes:{estilo:jf.value}};if(ig.value)es.longo={codigo:ig.value}
   if(ic.value)r.corte=ic.value;if(iu.value)r.duracao=+iu.value;if(ik.value)r.longo_min=+ik.value;if(Object.keys(r).length)es.ritmo=r
   if(!Object.keys(es).length)throw Error('Escolha pelo menos uma parte do pacote.')
   const sem=t=>t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]/g,'')
   await gravar(it,{tipo:'pacote',nome:ia.value.trim(),descricao:ib.value.trim(),licenca:'DASSH',definicao:{palavras:[...new Set(lista(iw.value).map(sem).filter(Boolean))].slice(0,40),escolhas:es}})})
 }

 // ------------------------------------------------------------ busca na internet
 const hf=async c=>{const r=await fetch(HF+'api/'+c,{credentials:'omit',referrerPolicy:'no-referrer'});if(!r.ok)throw Error(r.status===429?'O catálogo pediu uma pausa. Espere um minuto e busque de novo.':'O catálogo não respondeu ('+r.status+').');return r.json()}
 function abrirBusca(){
  if(busca.firstChild)return busca.replaceChildren()
  const [l,i]=campo('Nome ou idioma da voz','pt-br',{maxLength:60}),r=h('div',{class:'cr-lista'}),b=h('button',{type:'submit',class:'cr-ok'},'Buscar'),f=h('form',{},h('p',{},'Procura no Hugging Face vozes no formato que os agentes usam. As que proíbem uso comercial aparecem, mas não podem ser adicionadas.'),l,h('div',{class:'cr-acoes'},b,acao('Fechar',async()=>busca.replaceChildren())))
  let vez=0
  f.onsubmit=async e=>{
   e.preventDefault();const g=++vez;b.disabled=true;r.replaceChildren(h('div',{class:'cr-osso'}),h('div',{class:'cr-osso'}))
   try{
    const a=await hf('models?limit=40&sort=downloads&search='+encodeURIComponent('piper '+i.value.trim()))
    if(g!==vez)return
    const ordem={livre:0,credito:1,conferir:2,proibida:3},v=a.map(m=>({m,...lerLicenca(m.tags)})).sort((x,y)=>ordem[x.uso]-ordem[y.uso])
    r.replaceChildren(...(v.length?v.map(resultado):[h('p',{},'Nenhuma voz com esse nome. Tente "pt-br" ou "portuguese".')]))
   }catch(x){if(g===vez)r.replaceChildren(h('p',{class:'cr-erro'},x.message==='Failed to fetch'?'Sem conexão com o catálogo.':x.message))}finally{b.disabled=false}
  }
  busca.replaceChildren(f,r);f.requestSubmit()
 }
 function resultado({m,l,uso}){
  const texto={livre:'Permite uso comercial',credito:'Permite uso comercial com crédito',conferir:'Licença não declarada: conferir',proibida:'Proíbe uso comercial'}[uso]
  const c=h('article',{class:'cr-item'}),caixa=h('div',{class:'cr-lista'})
  const selo=h('span',{class:'cr-selo'},texto);selo.dataset.e=uso==='proibida'?'suspensa':uso==='conferir'?'candidata':'aprovada'
  c.append(h('div',{class:'cr-cab'},h('h2',{},m.id.split('/').pop(),h('small',{},m.id.split('/')[0])),selo,h('p',{},(l||'sem licença declarada')+' · '+Number(m.downloads||0).toLocaleString('pt-BR')+' downloads no mês')),
   h('div',{class:'cr-acoes'},uso==='proibida'?null:acao('Ver vozes',async()=>{
    const info=await hf('models/'+m.id),arv=await hf('models/'+m.id+'/tree/'+info.sha+'?recursive=true'),v=pares(arv).slice(0,12)
    caixa.replaceChildren(...(v.length?v.map(p=>nova(m,info.sha,p,l,uso)):[h('p',{},'Este pacote não tem voz no formato dos agentes.')]))
   },true),h('a',{href:HF+m.id,target:'_blank',rel:'noopener noreferrer'},'Abrir a página')),caixa)
  return c
 }
 function nova(m,sha,p,l,uso){
  const arq=p.modelo.path.split('/').pop().replace('.onnx',''),url=x=>HF+m.id+'/resolve/'+sha+'/'+x.split('/').map(encodeURIComponent).join('/')
  const ja=itens.find(x=>x.arquivos?.some(a=>a.sha256===p.modelo.lfs.oid))
  if(ja)return h('p',{},arq+' já está no catálogo como '+ja.nome+' ('+ja.codigo+').')
  const [a,ia]=campo('Nome para o assinante',arq.split('-').slice(1,2).join('')||arq,{required:true,minLength:2,maxLength:60}),g=h('select',{},new Option('Feminina','f'),new Option('Masculina','m')),f=h('form',{},h('p',{},arq+' · '+mega(p.modelo.size)),a,h('label',{},'Voz',g))
  const b=h('button',{type:'submit',class:'cr-ok'},'Adicionar e testar');f.append(h('div',{class:'cr-acoes'},b))
  f.onsubmit=async e=>{
   e.preventDefault();if(b.disabled)return;b.disabled=true
   try{
    const bruto=await(await fetch(url(p.config.path),{credentials:'omit',referrerPolicy:'no-referrer'})).arrayBuffer()
    if(bruto.byteLength!==p.config.size)throw Error('A configuração desta voz veio diferente do catálogo.')
    const s256=await mao(bruto)
    const n=await get(ag.rpc('catalogo_salvar',{p_item:{tipo:'voz',nome:ia.value.trim(),motor:'piper',definicao:{genero:g.value,origem:m.id},descricao:g.value==='f'?'Voz feminina.':'Voz masculina.',
     licenca:l||'',licenca_url:HF+m.id,atribuicao:uso==='credito'?('Voz: '+m.id+' ('+l.toUpperCase()+')').slice(0,200):'',
     arquivos:[{nome:'modelo.onnx',url:url(p.modelo.path),sha256:p.modelo.lfs.oid,bytes:p.modelo.size},{nome:'modelo.onnx.json',url:url(p.config.path),sha256:s256,bytes:p.config.size}]}}))
    trocar(await get(ag.rpc('catalogo_mudar',{p_codigo:n.codigo,p_revisao:n.revisao,p_estado:'em_teste',p_nota:null})))
    f.replaceWith(h('p',{},n.nome+' entrou no catálogo como '+n.codigo+' e foi para teste.'));dizer(n.nome+' foi para teste.')
   }catch(x){dizer(x.message||'Não foi confirmado.',true);b.disabled=false}
  }
  return f
 }

 dizer('O que for aprovado vai sozinho para os agentes e aparece no Estúdio quando eles confirmam.')
 const ciclo=async()=>{if(!vivo())return;if(document.visibilityState==='visible')await carregar().catch(()=>{});if(vivo())setTimeout(ciclo,15000)}
 const comecar=()=>carregar().then(()=>setTimeout(ciclo,15000)).catch(e=>{
  if(!vivo())return
  quadro.replaceChildren(h('p',{class:'cr-erro'},/schema cache|does not exist/i.test(e.message)?'O catálogo ainda não foi instalado no banco.':'Não deu para carregar o catálogo. '+(e.message||'')),acao('Tentar de novo',async()=>comecar()))})
 return comecar()
}
