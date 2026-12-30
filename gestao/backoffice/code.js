// DASSH Code no Back-office: pedidos de teste, clientes, uso e monitoramento. Usa as mesmas peças das outras telas.
// Todo texto vindo do banco entra por textContent (n()): nome e motivo são digitados por estranhos.
const CODE_NOME='Code';
const CODE_PAGINAS=['code','codepedidos','codeclientes','codeuso','codemonitor'];
const podeCode=()=>!session?.projetos||session.projetos.includes('*')||session.projetos.some(p=>/code/i.test(p));
const doCode=()=>(proj==='todos'||proj==='code')&&podeCode();
const GH_REPO='ClaudioSirimarco/dassh-code-download';
const MQTT=['wss://broker.emqx.io:8084/mqtt','wss://broker.hivemq.com:8884/mqtt']; // os mesmos de code/app/ponte-remota.js
const PLATAFORMAS=[['web','Web'],['windows','Windows'],['linux','Linux'],['mac','Mac'],['celular','Celular']];
const ARQUIVOS=[['windows','Windows',/Conector-Windows\.exe$/i],['linux','Linux',/Conector-Linux.*\.tar\.gz$/i],['mac','Mac',/Conector-macOS\.dmg$/i]];
const ESTADO_PEDIDO={pendente:['atencao','Pendente'],aprovado:['ok','Aprovado'],recusado:['falha','Recusado'],expirado:['neutro','Expirado']};

let C=codeNovo();
function codeNovo(s){return{s,dados:null,erro:null,espera:false,lendo:false,sondas:null,sondando:false,gh:null,ghEm:0,decisoes:new Map(),falha:null,filtroP:'pendente',filtroA:'todas'}}
const codeSessao=()=>{if(C.s!==session)C=codeNovo(session);return C};

// ====== dados ======
async function codeCarregar(token){
 const c=codeSessao();if(!podeCode()||c.lendo)return;
 codeSondar();
 c.lendo=true;const inicio=Date.now();
 try{
  const x=await api('POST','/rest/v1/rpc/code_admin_painel',{},token);if(c!==C)return;
  if(!x||!x.clientes){c.erro='O banco não confirmou o acesso desta conta ao Code';return}
  c.dados=x;c.erro=null;c.espera=false;
  // a decisão já confirmada sai do remendo quando uma leitura posterior a ela chega
  for(const [id,d] of c.decisoes)if(d.salvo&&d.salvo<inicio)c.decisoes.delete(id);
 }catch(e){
  if(c!==C)return;
  if(e.status===401)throw e;
  if(e.status===404){c.espera=true;c.erro=null}
  else c.erro=e.status===403?'O banco recusou o acesso ao Code':motivo(e);
 }finally{c.lendo=false}
}
async function codeRecarregar(){
 const s=session;if(!s)return;
 if(!await renovar())return;
 try{await codeCarregar(s.access_token)}catch(_){return sessaoTerminou()}
 if(session===s)render();
}
const codePedidos=()=>(C.dados?.pedidos||[]).map(p=>C.decisoes.has(p.id)?{...p,...C.decisoes.get(p.id).campos}:p);
const codePendentes=()=>codePedidos().filter(p=>p.estado==='pendente');

// ====== sondas do navegador ======
const PAGINAS_CODE=[
 ['pg.vitrine','Página do produto','/code/','Confira a última publicação do site (repositório dassh, GitHub Pages) e o status do GitHub.'],
 ['pg.app','Plataforma web','/code/app/','Sem esta página ninguém usa o DASSH Code no navegador. Confira code/app/index.html na main e a publicação do GitHub Pages.'],
 ['pg.appjs','Programa da plataforma (app.js)','/code/app/app.js','A plataforma abre em branco sem este arquivo. Restaure code/app/app.js pela última versão boa e republique.'],
 ['pg.baixar','Baixar o Conector','/code/app/baixar/','Quem é novo não consegue instalar. Confira code/app/baixar/index.html e os links das Releases.'],
 ['pg.agente','Página do Conector','/code/app/agente/','Confira code/app/agente/index.html na main do site.'],
 ['pg.planos','Planos e preços','/code/planos/','Confira code/planos/index.html. Enquanto a página não for publicada, a ausência não é falha.',true],
 ['pg.termos','Termos de uso','/code/termos/','Documento obrigatório para vender: republique code/termos/.'],
 ['pg.privacidade','Privacidade','/code/privacidade/','Documento obrigatório (LGPD): republique code/privacidade/.'],
 ['pg.status','Página de situação','/code/status/','Republique code/status/. É para lá que o cliente vai quando algo falha.']];
async function codeHttp(url,o={}){
 const t0=performance.now();
 try{const r=await fetch(url,{method:o.metodo||'GET',cache:'no-store',headers:o.headers,signal:AbortSignal.timeout(8000)});const texto=o.texto&&r.ok?await r.text():null;
  return{ok:r.ok,status:r.status,ms:Math.round(performance.now()-t0),texto,mod:r.headers.get('last-modified'),resto:r.headers.get('x-ratelimit-remaining')}}
 catch(e){return{ok:false,status:0,ms:Math.round(performance.now()-t0),erro:e?.name==='TimeoutError'?'Sem resposta em 8 s':'Sem conexão'}}
}
function codeSocket(url){
 return new Promise(fim=>{
  const t0=performance.now();let ws,feito=false,prazo=0;
  const sair=(ok,erro)=>{if(feito)return;feito=true;clearTimeout(prazo);try{ws.close()}catch(_){}fim({ok,ms:Math.round(performance.now()-t0),erro})};
  try{ws=new WebSocket(url,'mqtt')}catch(_){return sair(false,'O navegador bloqueou a conexão')}
  prazo=setTimeout(()=>sair(false,'Sem resposta em 8 s'),8000);
  ws.onopen=()=>sair(true);ws.onerror=()=>sair(false,'Conexão recusada ou bloqueada pela rede');
 });
}
const versaoNum=v=>String(v||'').replace(/^v/i,'').split(/[.+-]/).map(x=>parseInt(x,10)||0);
const versaoCmp=(a,b)=>{const x=versaoNum(a),y=versaoNum(b);for(let i=0;i<Math.max(x.length,y.length);i++){const d=(x[i]||0)-(y[i]||0);if(d)return d}return 0};
// Última versão publicada e, por sistema, a mais nova que tem arquivo.
function codeReleases(lista){
 const rs=(Array.isArray(lista)?lista:[]).filter(r=>!r.draft&&!r.prerelease).sort((a,b)=>versaoCmp(b.tag_name,a.tag_name));
 const por={};for(const [id,,re] of ARQUIVOS)for(const r of rs){const a=(r.assets||[]).find(x=>re.test(x.name));if(a){por[id]={versao:r.tag_name.replace(/^v/,''),nome:a.name,bytes:a.size};break}}
 return{ultima:rs[0]?.tag_name?.replace(/^v/,'')||null,lista:rs,por};
}
// Os links de download da página "Baixar" apontam para arquivos que existem mesmo?
function codeLinks(html,rel){
 const ruins=[],vistos=new Set();
 for(const m of String(html||'').matchAll(/releases\/(latest\/download|download\/([^/"'\s]+))\/([^"'\s?#]+)/g)){
  const [todo,,tag,nome]=m;if(vistos.has(todo))continue;vistos.add(todo);
  const r=tag?rel.lista.find(x=>x.tag_name===tag):rel.lista[0];
  if(!(r?.assets||[]).some(a=>a.name===nome))ruins.push(nome+' ('+(tag||'última versão')+')');
 }
 return{total:vistos.size,ruins};
}
async function codeSondar(forcar){
 const c=codeSessao();if(c.sondando)return;c.sondando=true;
 try{
  const [paginas,auth,brokers]=await Promise.all([
   Promise.all(PAGINAS_CODE.map(p=>codeHttp(p[2],{metodo:p[0]==='pg.appjs'?'HEAD':'GET',texto:p[0]==='pg.baixar'||p[0]==='pg.app'}))),
   codeHttp(NUVEM+'/auth/v1/health',{headers:{apikey:NUVEM_CHAVE}}),
   Promise.all(MQTT.map(codeSocket))]);
  // a API pública do GitHub permite 60 consultas por hora: uma a cada 10 min basta
  if(forcar||!c.gh||!c.gh.ok||Date.now()-c.ghEm>600000){
   const g=await codeHttp('https://api.github.com/repos/'+GH_REPO+'/releases?per_page=15',{texto:1});
   let rel=null;try{if(g.ok)rel=codeReleases(JSON.parse(g.texto))}catch(_){g.ok=false;g.erro='Resposta ilegível'}
   c.gh={ok:g.ok,status:g.status,ms:g.ms,resto:g.resto,erro:g.erro,rel:rel||c.gh?.rel||null,em:Date.now()};c.ghEm=Date.now();
  }
  if(c!==C)return;
  c.sondas={em:Date.now(),paginas,auth,brokers,casco:null};
  const sw=await codeHttp('/code/app/sw.js',{texto:1});c.sondas.casco=(sw.texto||'').match(/VERSAO\s*=\s*["']([^"']+)["']/)?.[1]||null;
 }finally{c.sondando=false}
 if(c===C&&session&&last&&shell)render();
}
// ---- uma lista só, com estado, tempo, último teste e o que fazer
function codeItens(){
 const s=C.sondas,l=[];if(!s)return l;
 const item=(id,grupo,nome,nivel,texto,ms,em,fazer,onde)=>l.push({id,grupo,nome,nivel,texto,ms,em,fazer,onde});
 const http=x=>x.status?'HTTP '+x.status:x.erro||'Sem resposta';
 PAGINAS_CODE.forEach(([id,nome,url,fazer,opcional],i)=>{const r=s.paginas[i],falta=opcional&&r.status===404;
  item(id,'Páginas e arquivos',nome,r.ok?'ok':falta?'neutro':'falha',url+' · '+(falta?'ainda não publicada':http(r)),r.ms,s.em,fazer,url)});
 const g=C.gh,rel=g?.rel,semGh=g&&!g.ok?(g.status===403||g.status===429?'Limite de consultas do GitHub atingido neste endereço':g.erro||'HTTP '+g.status):null;
 const fazGh='Abra as Releases do repositório '+GH_REPO+'. Se for limite de consultas, aguarde uma hora; se faltar arquivo, gere e anexe na release.',ondeGh='https://github.com/'+GH_REPO+'/releases';
 item('gh.api','Versões e downloads','Última versão do Conector',!rel?'neutro':semGh?'atencao':'ok',rel?'v'+rel.ultima+(semGh?' · '+semGh+'; mostrando a última leitura':''):semGh||'Consultando…',g?.ms,g?.em,fazGh,ondeGh);
 for(const [id,nome] of ARQUIVOS){
  const a=rel?.por[id],atras=a&&versaoCmp(a.versao,rel.ultima)<0;
  item('gh.'+id,'Versões e downloads','Arquivo para '+nome,!rel?'neutro':!a?'falha':atras?'atencao':'ok',
   !rel?'Sem leitura do GitHub':!a?'Nenhuma versão publicada tem o arquivo':a.nome+' · v'+a.versao+(atras?' · desigual: as outras plataformas estão na v'+rel.ultima:''),g?.ms,g?.em,
   atras?'Gere o '+nome+' na v'+rel.ultima+' e anexe na release, ou avise na página Baixar que o '+nome+' segue na v'+a.versao+'.':fazGh,ondeGh);
 }
 const baixar=s.paginas[PAGINAS_CODE.findIndex(p=>p[0]==='pg.baixar')];
 if(rel&&baixar.texto){const k=codeLinks(baixar.texto,rel);item('gh.links','Versões e downloads','Links da página Baixar',k.ruins.length?'falha':k.total?'ok':'atencao',k.ruins.length?'Sem arquivo: '+k.ruins.join(', '):k.total+' link(s) com arquivo publicado',baixar.ms,s.em,'Ajuste os links em code/app/baixar/ ou anexe o arquivo que falta na release.','/code/app/baixar/')}
 const js=s.paginas[PAGINAS_CODE.findIndex(p=>p[0]==='pg.appjs')];
 item('ver.web','Versões e downloads','Versão publicada da plataforma web',js.ok&&s.casco?'ok':'atencao',(s.casco?'casco '+s.casco:'casco não lido')+(js.mod?' · app.js de '+dt(js.mod):''),js.ms,s.em,'Compare com a main do site. Se o casco estiver velho, troque VERSAO em code/app/sw.js ao publicar.','/code/app/');
 item('nuvem.login','Login e conexão','Login (Supabase)',s.auth.ok?'ok':'falha',http(s.auth),s.auth.ms,s.em,'Ninguém consegue entrar. Abra o painel do Supabase: projeto pausado, limite do plano ou incidente em status.supabase.com.','https://status.supabase.com/');
 const vivos=s.brokers.filter(x=>x.ok).length;
 s.brokers.forEach((r,i)=>item('mqtt.'+i,'Login e conexão','Conexão do celular · servidor '+(i+1),r.ok?'ok':vivos?'atencao':'falha',new URL(MQTT[i]).host+' · '+(r.ok?'aceitou a conexão':r.erro),r.ms,s.em,
  vivos?'O outro servidor segura o celular. São servidores públicos: se a falha persistir, troque-o em SERVIDORES (ponte-remota.js e Conector).':'O celular não alcança o computador. Confira a rede deste aparelho; se for geral, troque os servidores em SERVIDORES (ponte-remota.js e Conector).'));
 return l;
}
function codeFuncoes(){
 return(C.dados?.saude?.funcoes||[]).map(f=>{const ok=Date.parse(f.ultimo_ok)||0,er=Date.parse(f.ultimo_erro)||0;
  return{id:'fn.'+f.nome,grupo:'Funções na nuvem',nome:String(f.nome),nivel:er>ok?'falha':ok?'ok':'neutro',
   texto:er>ok?'Último resultado foi erro, '+ha(f.ultimo_erro):ok?'Último sucesso '+ha(f.ultimo_ok)+(er?' · último erro '+ha(f.ultimo_erro):''):'Ainda sem execução registrada',ms:null,em:Date.parse(C.dados.gerado_em)||null,
   fazer:'Abra os registros da função no painel do Supabase (Edge Functions), corrija a causa e execute de novo.',onde:'https://supabase.com/dashboard/project/hxrdhetvrejiyrfdcfjo/functions'}});
}
const codeTodos=()=>[...codeItens(),...codeFuncoes()];
const codeQuando=em=>em?ha(new Date(em).toISOString()):'sem registro';

// ====== telas ======
const codeAbrirItem=id=>()=>gavetaAbrir({tipo:'codeitem',id}),codeAbrirPedido=id=>()=>gavetaAbrir({tipo:'codepedido',id}),codeAbrirAssin=id=>()=>gavetaAbrir({tipo:'codeassin',id});
// Mostra o que impede a leitura do banco. Devolve true quando há dados para desenhar.
function codeBanco(c){
 codeSessao();
 if(C.dados){if(C.erro){const b=bloco(c,'Não consegui atualizar');b.append(n('p',C.erro+'. Mostrando o que já estava aqui.','txt'),button('Tentar de novo',codeRecarregar,'cd-bt'))}return true}
 if(C.espera){const b=bloco(c,'Aguardando a atualização do banco',estado('neutro','Ainda não disponível'));b.append(n('p','As funções do Code ainda não existem no banco. Clientes, pedidos e uso aparecem aqui assim que a atualização for aplicada. O monitoramento já funciona.','txt'),button('Tentar de novo',codeRecarregar,'cd-bt'))}
 else if(C.erro){const b=bloco(c,'Consulta indisponível',estado('falha','Não carregou'));b.append(n('p',C.erro+'. Nada foi alterado.','txt'),button('Tentar de novo',codeRecarregar,'primary cd-bt'))}
 else c.append(skeleton());
 return false;
}
function codeSituacao(c){
 const l=codeTodos(),f=l.filter(i=>i.nivel==='falha').length,a=l.filter(i=>i.nivel==='atencao').length,pg=Number(C.dados?.saude?.pagamentos_falhos_24h||0);
 const s=n('div',null,'sit '+(f?'falha':a||pg||!l.length?'atencao':'ok'));
 s.append(n('i'),n('strong',!l.length?'Testando…':f?(f===1?'1 item com falha':f+' itens com falha'):a||pg?(a+(pg?1:0))+' ponto(s) de atenção':'Tudo funcionando'),
  n('span',l.length?l.filter(i=>i.nivel==='ok').length+' de '+l.length+' funcionando · testado '+codeQuando(C.sondas?.em)+(pg?' · '+pg+' pagamento(s) com falha em 24 h':''):'sondas em andamento'),
  button('Monitoramento',()=>irPara('codemonitor')));
 c.append(s);
}
function codeTabelaPedidos(b,l,vazio){
 b.classList.add('cd-ped');
 return tabela(b,[['Pedido','larga'],['Empresa','larga sec'],['Recebido','curta sec'],['Situação','curta']],l.map(p=>({abre:codeAbrirPedido(p.id),cel:[dupla(p.nome||'Sem nome',p.email||''),p.empresa||'—',ha(p.criado_em),estado(...(ESTADO_PEDIDO[p.estado]||['neutro',String(p.estado)]))]})),vazio);
}
function vCode(c){
 codeSessao();codeSituacao(c);
 const ruins=codeTodos().filter(i=>i.nivel==='falha'||i.nivel==='atencao');
 if(ruins.length)codeTabelaSondas(bloco(c,'O que pede atenção',ruins.length+' item(ns)'),ruins);
 const g=n('div',null,'cd-atalhos');for(const [t,id] of [['Pedidos de teste','codepedidos'],['Clientes e assinaturas','codeclientes'],['Utilização','codeuso'],['Monitoramento','codemonitor']])if(podeVer(id))g.append(button(t,()=>irPara(id)));c.append(g);
 if(!codeBanco(c))return;
 const d=C.dados,k=d.clientes,pen=codePendentes(),u=d.uso||{};
 // gestor e leitura recebem os números de clientes vazios do banco: não mostra
 if(k.total!=null)medidas(c,[['Clientes',num(k.total),num(k.novos_7d)+' novo(s) em 7 dias'],['Em teste',num(k.teste)],['Pagantes',num(k.pagantes)],['Inadimplentes',num(k.inadimplentes),'',Number(k.inadimplentes)?'atencao':'']]);
 if(podeVer('codepedidos'))codeTabelaPedidos(bloco(c,'Pedidos pendentes',pen.length+' aguardando'),pen.slice(0,5),'Nenhum pedido aguardando resposta.');
 pares(bloco(c,'Uso',button('Ver utilização',()=>irPara('codeuso'))),[['Ativos em 24 h',num(u.ativos_24h)],['Ativos em 7 dias',num(u.ativos_7d)]]);
}
function codeFiltros(opcoes,atual,escolher){
 const d=n('div',null,'cd-filtros');d.setAttribute('role','group');d.setAttribute('aria-label','Filtro');
 for(const [id,t] of opcoes){const b=button(t,()=>{escolher(id);render()},id===atual?'on':'');b.setAttribute('aria-pressed',String(id===atual));d.append(b)}
 return d;
}
function vCodePedidos(c){
 if(!codeBanco(c))return;
 codeFalha(c);
 const l=codePedidos(),q=e=>l.filter(p=>p.estado===e).length;
 medidas(c,[['Pendentes',num(q('pendente')),'',q('pendente')?'atencao':''],['Aprovados',num(q('aprovado'))],['Recusados',num(q('recusado'))],['Expirados',num(q('expirado'))]]);
 c.append(codeFiltros([['pendente','Pendentes'],['aprovado','Aprovados'],['recusado','Recusados'],['expirado','Expirados'],['todos','Todos']],C.filtroP,v=>C.filtroP=v));
 const f=l.filter(p=>C.filtroP==='todos'||p.estado===C.filtroP).sort((a,b)=>Date.parse(b.criado_em)-Date.parse(a.criado_em));
 codeTabelaPedidos(bloco(c,'Pedidos de teste',f.length+' na lista'),f,C.filtroP==='pendente'?'Nenhum pedido aguardando resposta.':'Nenhum pedido nesta situação.');
}
function codeFalha(c){
 const f=C.falha;if(!f)return;
 const b=bloco(c,'A decisão não foi salva',estado('falha','Desfeita'));b.append(n('p',f.nome+': '+f.motivo+'. O pedido voltou para como estava.','txt'));
 const a=n('div',null,'cd-acoes');a.append(button('Tentar de novo',()=>{const x=codePedidos().find(p=>p.id===f.id);C.falha=null;render();if(x&&x.estado==='pendente')codeConfirmar(x,f.decisao,f)},'primary'),button('Dispensar',()=>{C.falha=null;render()}));b.append(a);
}
// ---- confirmação fora da árvore que se atualiza: o que está digitado não some
function codeConfirmar(p,decisao,antes={}){
 const ap=decisao==='aprovar',d=n('dialog',null,'sair'),msg=n('p',null,'cd-msg');msg.setAttribute('role','alert');
 const l=n('label',ap?'Dias de teste':'Motivo da recusa'),i=n(ap?'input':'textarea');
 if(ap){i.type='number';i.min=1;i.max=365;i.inputMode='numeric';i.value=antes.dias||15}else{i.rows=3;i.maxLength=500;i.value=antes.motivoTxt||''}
 l.append(i);
 const a=n('div',null,'porta-acoes'),vai=button(ap?'Aprovar o teste':'Recusar o pedido',()=>{
  const dias=ap?Number(i.value):null,txt=ap?null:i.value.trim();
  if(ap&&!(Number.isInteger(dias)&&dias>=1&&dias<=365)){msg.textContent='Informe um número de dias entre 1 e 365.';i.focus();return}
  if(!ap&&!txt){msg.textContent='Escreva o motivo da recusa.';i.focus();return}
  // o banco só decide com o código do autenticador na sessão (aal2)
  d.close();comCodigo(()=>codeDecidir(p,decisao,dias,txt),'Aprovar ou recusar um pedido pede o código do autenticador.');
 },'primary');
 a.append(vai,button('Cancelar',()=>d.close()));
 d.append(n('h2',ap?'Aprovar este pedido?':'Recusar este pedido?'),n('p',(p.nome||'Sem nome')+' · '+(p.email||''),'faint'),l,msg,a);
 d.addEventListener('close',()=>d.remove(),{once:true});document.body.append(d);d.showModal();i.focus();
}
async function codeDecidir(p,decisao,dias,motivoTxt){
 const c=C,s=session;if(!s||c.decisoes.has(p.id))return;
 c.falha=null;c.decisoes.set(p.id,{campos:{estado:decisao==='aprovar'?'aprovado':'recusado',decidido_em:new Date().toISOString(),...(motivoTxt?{motivo_decisao:motivoTxt}:{})},salvo:0});
 render();
 try{
  if(!await renovar())throw Error('Sessão vencida');
  const r=await api('POST','/rest/v1/rpc/code_admin_decidir_pedido',{p_id:p.id,p_decisao:decisao,p_dias:dias,p_motivo:motivoTxt},s.access_token);
  if(!r?.ok)throw Error(String(r?.erro||'O banco não confirmou'));
  if(c!==C)return;c.decisoes.get(p.id).salvo=Date.now();render();codeRecarregar();
 }catch(e){
  if(c!==C||session!==s)return;c.decisoes.delete(p.id);
  c.falha={id:p.id,nome:p.nome||'Pedido',decisao,dias,motivoTxt,motivo:e.status===404?'o banco ainda não foi atualizado':motivo(e).replace(/\.$/,'')};
  gavetaFechar();render();
 }
}
const reais=v=>v==null?'—':Number(v).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
const dataCurta=v=>v&&!isNaN(Date.parse(v))?new Date(v).toLocaleDateString('pt-BR',{timeZone:/T/.test(v)?'America/Sao_Paulo':'UTC',day:'2-digit',month:'2-digit',year:'2-digit'}):'—';
const diasAte=v=>v&&!isNaN(Date.parse(v))?Math.ceil((Date.parse(v)-Date.now())/86400000):null;
function grupoAssin(a){const e=String(a.estado||'').toLowerCase();return/inadimpl|atras|vencid|past_due|overdue/.test(e)?'inadimplentes':/teste|trial/.test(e)?'teste':/cancel|encerr|expir/.test(e)?'encerradas':/ativ|pag|active/.test(e)?'pagantes':'outras'}
const nivelAssin=a=>({pagantes:'ok',teste:'atencao',inadimplentes:'falha'})[grupoAssin(a)]||'neutro';
function codeTabelaAssin(b,l,vazio){
 b.classList.add('cd-ass');
 return tabela(b,[['Cliente','larga'],['Plano','curta sec'],['Situação','curta'],['Valor','num sec'],['Vence','curta']],l.map(a=>{const d=diasAte(a.vence_em);
  return{abre:codeAbrirAssin(a.id),cel:[a.cliente||'—',a.plano||'—',estado(nivelAssin(a),String(a.estado||'—')),reais(a.valor),dupla(dataCurta(a.vence_em),d==null?'':d<0?'há '+(-d)+' d':d===0?'hoje':'em '+d+' d')]}}),vazio);
}
function vCodeClientes(c){
 if(!codeBanco(c))return;
 const k=C.dados.clientes,l=[...(C.dados.assinaturas||[])].sort((a,b)=>(Date.parse(a.vence_em)||Infinity)-(Date.parse(b.vence_em)||Infinity));
 medidas(c,[['Clientes',num(k.total)],['Em teste',num(k.teste)],['Pagantes',num(k.pagantes)],['Inadimplentes',num(k.inadimplentes),'',Number(k.inadimplentes)?'atencao':''],['Novos em 7 dias',num(k.novos_7d)]]);
 const prox=l.filter(a=>{const d=diasAte(a.vence_em);return d!=null&&d<=14&&grupoAssin(a)!=='encerradas'});
 codeTabelaAssin(bloco(c,'Vencimentos','vencidas e próximos 14 dias'),prox,'Nada vence nos próximos 14 dias.');
 c.append(codeFiltros([['todas','Todas'],['teste','Teste'],['pagantes','Pagantes'],['inadimplentes','Inadimplentes'],['encerradas','Encerradas']],C.filtroA,v=>C.filtroA=v));
 const f=l.filter(a=>C.filtroA==='todas'||grupoAssin(a)===C.filtroA);
 codeTabelaAssin(bloco(c,'Assinaturas',f.length+' na lista'),f,'Nenhuma assinatura nesta situação.');
}
function codeVersao(v){
 const rel=C.gh?.rel,p=String(v.plataforma||'').toLowerCase().replace('macos','mac');
 if(!['windows','linux','mac'].includes(p))return['neutro','Sem comparação'];
 const a=rel?.por[p];if(!a)return['neutro','Sem leitura do GitHub'];
 if(versaoCmp(v.versao,a.versao)<0)return['atencao','Desatualizada: há v'+a.versao];
 return versaoCmp(a.versao,rel.ultima)<0?['atencao','Atrás das outras: v'+rel.ultima]:['ok','Atual'];
}
function vCodeUso(c){
 if(!codeBanco(c))return;
 const u=C.dados.uso||{},pp=u.por_plataforma||{},total=PLATAFORMAS.reduce((s,[id])=>s+Number(pp[id]||0),0),vs=[...(u.versoes||[])].sort((a,b)=>Number(b.qtde)-Number(a.qtde));
 const velhas=vs.filter(v=>codeVersao(v)[1].startsWith('Desatualizada')).reduce((s,v)=>s+Number(v.qtde||0),0);
 medidas(c,[['Ativos em 24 h',num(u.ativos_24h)],['Ativos em 7 dias',num(u.ativos_7d)],['Em versão desatualizada',num(velhas),'',velhas?'atencao':'']]);
 const b=bloco(c,'Por plataforma','participação no uso'),m=n('div',null,'mdr');
 for(const [id,rot] of PLATAFORMAS){const q=Number(pp[id]||0),x=n('div');x.append(n('span',rot),barra(total?100*q/total:0,'ok'),n('strong',num(q)+(total?' · '+Math.round(100*q/total)+'%':'')));m.append(x)}
 b.append(m);
 const bv=bloco(c,'Versões em uso',C.gh?.rel?'última publicada v'+C.gh.rel.ultima:'consultando o GitHub…');bv.classList.add('cd-uso');
 tabela(bv,[['Versão','larga'],['Plataforma','curta'],['Qtde','num'],['Situação','larga']],vs.map(v=>({cel:[v.versao||'—',PLATAFORMAS.find(x=>x[0]===String(v.plataforma).toLowerCase())?.[1]||v.plataforma||'—',num(v.qtde),estado(...codeVersao(v))]})),'Nenhuma versão registrada ainda.');
}
function codeTabelaSondas(b,l){
 b.classList.add('cd-son');
 return tabela(b,[['Item','larga'],['O que se viu','larga'],['Resposta','num'],['Testado','num sec']],l.map(i=>({abre:codeAbrirItem(i.id),cel:[estado(i.nivel,i.nome),i.texto,i.ms==null?'—':num(i.ms)+' ms',codeQuando(i.em)]})));
}
function vCodeMonitor(c){
 codeSessao();codeSituacao(c);
 const l=codeTodos();
 const g=n('div',null,'cd-atalhos');g.append(button('Testar agora',()=>{codeSondar(true);codeRecarregar()},'primary'));c.append(g);
 if(!C.sondas){c.append(skeleton());return}
 const ruins=l.filter(i=>i.nivel==='falha'||i.nivel==='atencao');
 if(ruins.length){const b=bloco(c,'O que fazer agora'),d=n('div',null,'cd-fazer');for(const i of ruins){const x=n('div');x.append(estado(i.nivel,i.nome),n('p',i.fazer));d.append(x)}b.append(d)}
 for(const grupo of ['Páginas e arquivos','Versões e downloads','Login e conexão','Funções na nuvem']){
  const x=l.filter(i=>i.grupo===grupo),b=bloco(c,grupo,x.length?x.filter(i=>i.nivel==='ok').length+' de '+x.length+' funcionando':'');
  if(x.length)codeTabelaSondas(b,x);else b.append(n('p',C.espera?'Aguardando a atualização do banco.':C.dados?'Nenhuma função registrada ainda.':C.erro||'Carregando…','vazio'));
 }
 if(itensDe('codemonitor').length)tabelaItens(c,'codemonitor');
 else if(C.dados)pares(bloco(c,'Cobrança'),[['Pagamentos com falha em 24 h',num(C.dados.saude?.pagamentos_falhos_24h)]]);
 codeAlarmes(c);
}
// Alarme de verdade é o do vigia da plataforma (incidentes + e-mail), o mesmo dos outros produtos.
function codeAlarmes(c){
 const itens=(mon?.itens||[]).filter(i=>/code/i.test(i.projeto)),b=bloco(c,'Alarmes',estado(!mon?'neutro':itens.length?'ok':'atencao',!mon?'Sem leitura':itens.length?itens.length+' item(ns) no vigia':'Ainda não ligados'));
 if(!mon){b.append(n('p',monErro||'Carregando…','vazio'));return}
 if(!itens.length){b.append(n('p','O vigia da plataforma (incidentes e e-mail) ainda não mede nenhum item do Code. As sondas acima rodam só com esta tela aberta: se algo cair com ela fechada, ninguém é avisado.','txt'));return}
 tabelaIncidentes(b,(mon.incidentes||[]).filter(x=>/code/i.test(x.projeto)&&!x.resolvido_em),'Nenhum incidente aberto do Code.');
}
// ---- gaveta
function codeGaveta(g){
 let titulo,sub,corpo=n('div',null,'gv-c');
 if(g.tipo==='codeitem'){
  const i=codeTodos().find(x=>x.id===g.id);if(!i)return null;titulo=i.nome;sub=i.grupo+' · '+CODE_NOME;
  corpo.append(estado(i.nivel),n('p',i.texto,'gv-t'),n('h3','Se falhar, o que fazer'),n('p',i.fazer,'gv-t'));
  if(i.onde){const p=n('p',null,'gv-t');p.append(link('Abrir',i.onde));corpo.append(p)}
  corpo.append(n('h3','Dados'));pares(corpo,[['Último teste',codeQuando(i.em)],['Tempo de resposta',i.ms==null?'Não medido (informado pelo banco)':num(i.ms)+' ms']]);
 }else if(g.tipo==='codepedido'){
  const p=codePedidos().find(x=>x.id===g.id);if(!p)return null;titulo=p.nome||'Sem nome';sub='Pedido de teste · '+CODE_NOME;
  corpo.append(estado(...(ESTADO_PEDIDO[p.estado]||['neutro',String(p.estado)])));
  pares(corpo,[['E-mail',p.email||'—'],['Empresa',p.empresa||'—'],['Recebido',dt(p.criado_em)],...(p.decidido_em?[['Decidido',dt(p.decidido_em)]]:[])]);
  corpo.append(n('h3','Motivo informado'),n('p',p.motivo||'Não informado.','gv-t cd-livre'));
  if(p.motivo_decisao)corpo.append(n('h3','Motivo da recusa'),n('p',p.motivo_decisao,'gv-t cd-livre'));
  if(p.estado==='pendente'&&podeAgir()){const a=n('div',null,'cd-acoes');a.append(button('Aprovar',()=>codeConfirmar(p,'aprovar'),'primary'),button('Recusar',()=>codeConfirmar(p,'recusar')));corpo.append(a)}
 }else{
  const a=(C.dados?.assinaturas||[]).find(x=>x.id===g.id);if(!a)return null;titulo=a.cliente||'Assinatura';sub='Assinatura · '+CODE_NOME;
  corpo.append(estado(nivelAssin(a),String(a.estado||'—')));pares(corpo,[['Plano',a.plano||'—'],['Valor',reais(a.valor)],['Vence',dataCurta(a.vence_em)]]);
 }
 const c=n('div'),cab=n('header',null,'gv-h'),t=n('div');t.append(n('h2',titulo),n('p',sub));cab.append(t,button('Fechar',gavetaFechar));c.append(cab,corpo);return c;
}
// ---- selo na navegação e resumo no painel geral
function codeSelo(id){
 if(id==='codepedidos'){const q=codePendentes().length;return q?[q,'atencao',q+' pedido(s) aguardando']:null}
 if(id==='codemonitor'){const r=codeTodos().filter(i=>i.nivel==='falha'||i.nivel==='atencao');return r.length?[r.length,r.some(i=>i.nivel==='falha')?'falha':'atencao',r.length+' com problema']:null}
 return null;
}
function codeResumoPainel(c){
 if(!doCode())return;
 const r=codeTodos().filter(i=>i.nivel==='falha'||i.nivel==='atencao').length;
 pares(bloco(c,CODE_NOME,button('Abrir',()=>irPara('code','code'))),[['Sondas',!C.sondas?'Testando…':r?r+' com problema':'Tudo funcionando'],['Pedidos de teste pendentes',C.dados?num(codePendentes().length):C.espera?'Aguardando o banco':'—'],...(C.dados?.clientes.total==null?[]:[['Clientes',num(C.dados.clientes.total)]])]);
}
// pedido novo aparece sem esperar o ciclo geral de 60 s
setInterval(()=>{if(session&&last&&!document.hidden&&(tab==='code'||tab==='codepedidos')&&C.s===session&&!C.espera)codeRecarregar()},20000);
