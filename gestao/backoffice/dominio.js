// Dados privados recebidos apenas no retrato autorizado do monitor.
let domAba='Visão geral',domFiltro='Tudo'
const domExp=new Set(['/'])
function domMapa(c){
 const b=bloco(c,'Arquitetura · dassh.com.br','Fluxo de acesso e publicação')
 const linha=n('div',null,'dd-flow')
 for(const [i,[papel,marca,info]] of [
 ['01  /  Registro','Registro.br','Titularidade e renovação do .com.br'],
 ['02  /  Resolução DNS','Cloudflare','collins.ns.cloudflare.com · hugh.ns.cloudflare.com'],
 ['03  /  Hospedagem','GitHub Pages','O repositório DASSH publica HTML, CSS, JavaScript e mídias.'],
 ['04  /  Serviços','Supabase','O navegador chama as APIs por HTTPS. Autenticação, funções e PostgreSQL.']
 ].entries()){
 const x=n('div');x.append(n('small',papel),n('strong',marca),n('p',info));linha.append(x)
 }
 b.append(linha)
 const apps=n('div',null,'dd-apps')
 for(const [nome,rota,txt] of [
 ['Talent','/talent/app/','Supabase · hxrdhetvrejiyrfdcfjo · Conta, dados e autenticação. Photon para pesquisa de locais.'],
 ['Back-office','/gestao/backoffice/','Mesmo Supabase do Talent · dassh_admin_quem, dassh_monitor_painel e dassh_monitor_agir. O vigia consulta DNS, Registro.br e GitHub.'],
 ['Estúdio','/estudio/app/','Supabase · dmtcsbxfamrzszpccolz · Dados do Estúdio e controle dos agentes. Integrações Meta e YouTube.'],
 ['Code','/code/app/','Mesmo Supabase do Talent para conta e plano. O celular conversa com o computador por servidores de mensagem (MQTT), com o conteúdo cifrado. Downloads nas Releases do GitHub.'],
 ['Loja','/loja/','Páginas no GitHub Pages. Links externos para checkout Kiwify e ofertas da Shopee.']
 ]){
 const x=n('div');x.append(n('strong',nome),n('code',rota),n('p',txt));apps.append(x)
 }
 b.append(apps,n('p','O DNS aponta para o GitHub Pages. Após resolver o nome, o navegador acessa a hospedagem diretamente. O diagrama mostra as integrações identificadas no código.','dd-note'))
}
function domArvore(c,d){
 const rotas=d.rotas||[],bad=([r,p,s])=>p&&s!=null&&!(s>=200&&s<400)&&!(r==='/404.html'&&s===404)
 const b=bloco(c,'Árvore do domínio',rotas.filter(r=>r[1]).length+' páginas · '+rotas.filter(r=>!r[1]).length+' pastas sem índice')
 const bar=n('div',null,'dd-tabs')
 for(const f of ['Tudo','Páginas','Sem índice','Falhas'])bar.append(domBotao(f,domFiltro===f,()=>{domFiltro=f}))
 bar.append(domBotao('Expandir tudo',false,()=>rotas.forEach(r=>domExp.add(r[0]))),domBotao('Recolher',false,()=>{domExp.clear();domExp.add('/')}))
 b.append(bar)
 const arv=n('div',null,'dd-tree')
 arv.append(n('strong','dassh.com.br'))
 const dns=n('div',null,'dd-branch')
 for(const [host,code,tipo,alvo,proxy] of [
 ['Raiz','rede.dns','4 × A','GitHub Pages',false],
 ['www','dom.v6','CNAME','GitHub Pages → página inicial',false],
 ['hooks','dom.hooks','A','Serviço atrás do proxy',true],
 ['send','dom.send','CNAME','E-mail · send.forge.rmta.net',false],
 ['rsend','dom.rsend','CNAME','E-mail · rsend-sae1.forge.rmta.net',false]
 ]){
 const item=mon.itens.find(i=>i.codigo===code),row=n('div',null,'dd-row dd-dns')
 const nome=host==='Raiz'?'dassh.com.br':host+'.dassh.com.br'
 row.append(n('strong',nome),n('span',tipo+' · '+alvo),n('small',proxy?'Proxy ativo':'Só DNS'),estado(item?salaNivel(item):'neutro',item?NIVEL[salaNivel(item)]:'Aguardando'))
 dns.append(row)
 }
 arv.append(dns,n('p','Cloudflare · zona ativa, plano Free · inventário e proxy conferidos em 28/12/2026. O indicador de cada nome acompanha a resposta DNS.','dd-note'),n('strong','Páginas e pastas · dassh.com.br'))
 const filtro=r=>domFiltro==='Tudo'||(domFiltro==='Páginas'?r[1]:domFiltro==='Sem índice'?!r[1]:bad(r))
 const vis=rotas.filter(filtro)
 function ramo(parent){
 const box=n('div',null,'dd-branch')
 for(const item of rotas){
 const [r,p,s,v]=item,base=r.replace(/[^/]+\/?$/,'')
 if((r==='/'?'':base)!==parent||!vis.some(t=>t[0].startsWith(r)))continue
 const sub=r.endsWith('/')&&rotas.some(t=>t[0]!==r&&t[0].startsWith(r)),aberto=domExp.has(r)||domFiltro!=='Tudo'
 const row=n('div',null,'dd-row')
 const label=r==='/'?'/  ·  Raiz':r.substring(parent.length)
 const btn=sub?button((aberto?'▾  ':'▸  ')+label,()=>{domFiltro='Tudo';if(domExp.has(r))domExp.delete(r);else domExp.add(r);render()}):n('span',label)
 if(sub)btn.setAttribute('aria-expanded',String(aberto))
 btn.title=r
 const antigo=v&&idadeMin(v)>60
 row.append(btn,estado(!p||s==null||antigo?'neutro':bad(item)?'falha':'ok',!p?'Sem índice':s==null?'Aguardando':(antigo?'Antigo · ':'')+(s?'HTTP '+s:'Sem resposta')),n('small',v?dc(v):''))
 if(p){const a=n('a','Abrir ↗');a.href='https://dassh.com.br'+r;a.target='_blank';a.rel='noopener noreferrer';row.append(a)}
 box.append(row)
 if(sub&&aberto)box.append(ramo(r))
 }
 return box
 }
 arv.append(vis.length?ramo(''):n('p',rotas.length?'Nenhuma rota nessa seleção.':'Aguardando o inventário.'))
 b.append(arv,n('p','As pastas vêm do repositório, atualizado '+(d.git?dc(d.git):'—')+'. Uma pasta sem index.html pode conter arquivos e não representa uma queda.','dd-note'))
}
function domBotao(t,on,fn){const b=button(t,()=>{fn();render()});b.setAttribute('aria-pressed',String(on));return b}
function domRank(c,t,rows){
 const b=bloco(c,t),max=Math.max(1,...rows.map(r=>r[1]))
 if(!rows.length)b.append(n('p','Sem amostra disponível.','dd-note'))
 for(const [nome,v] of rows.slice(0,6)){
 const x=n('div',null,'dd-rank'),p=n('meter');p.max=max;p.value=v;p.setAttribute('aria-label',nome)
 x.append(n('span',nome),p,n('strong',num(v)));b.append(x)
 }
}
function domUso(c,d){
 const g=d.geo,h=d.horas||[],total=h.reduce((a,b)=>a+b,0)
 const par=n('div',null,'dd-pair'),b=bloco(par,'Aberturas por hora · Brasília',total?num(total)+' nas 24 faixas':'Sem amostra')
 const chart=n('div',null,'dd-chart'),max=Math.max(1,...h),agora=new Date(mon.agora)
 h.forEach((v,i)=>{
 const hora=new Date(+agora-(23-i)*3600000).toLocaleTimeString('pt-BR',{hour:'2-digit',timeZone:'America/Sao_Paulo'}).slice(0,2)
 const a=n('div'),svg=vetorNoc('svg',{viewBox:'0 0 10 100',preserveAspectRatio:'none'}),y=v*96/max
 svg.append(vetorNoc('rect',{x:0,y:100-y,width:10,height:y,rx:1,fill:'#40daba'}))
 a.title=hora+'h · '+num(v);a.append(n('small',v||''),svg,n('small',i%3===0?hora+'h':''));chart.append(a)
 })
 b.append(chart,n('p','Documentos visíveis com coleta ativa. Reaberturas podem se repetir. Sem contagem de pessoas únicas.','dd-note'))
 domRank(par,'Páginas mais abertas',d.top||[]);c.append(par)
 const geo=n('div',null,'dd-geo')
 for(const [k,t] of [['pais','Países'],['estado','Estados e regiões'],['cidade','Cidades']]){
 let m=new Map()
 for(const a of g?.origens||[]){let nome=a[k]||'Indefinido';if(k==='pais'&&/^[A-Z]{2}$/.test(nome))nome=new Intl.DisplayNames('pt-BR',{type:'region'}).of(nome);if(k!=='pais')nome+=' · '+(a.pais||'—');m.set(nome,(m.get(nome)||0)+Number(a.n))}
 domRank(geo,t,[...m].sort((a,b)=>b[1]-a[1]))
 }
 c.append(geo,n('p',(g?.fonte==='paginas'?'Requisições da coleta de páginas':'Sinais de desempenho e erros do site, Talent e Back-office')+' · Localização aproximada da rede · 24 h até '+(g?dc(g.em):'—')+' BRT'+(g&&idadeMin(g.em)>900?' · leitura antiga':'')+'. Até 100 origens.','dd-note'))
}
function vDominio(c){
 const d=mon.dominio||{},it=mon.itens.filter(doProjeto),item=k=>it.find(x=>x.codigo===k),site=item('site.inicio'),tls=item('dom.tls'),reg=item('rede.dominio')
 const rotas=d.rotas||[],pags=rotas.filter(x=>x[1]),saudavel=x=>x&&salaNivel(x)==='ok'
 const regOk=reg&&salaNivel(reg)!=='neutro'&&d.dias!=null
 medidas(c,[['dassh.com.br',saudavel(site)?'No ar':site&&salaNivel(site)==='falha'?'Falha':'—','HTTPS · página inicial'],['Renovação',regOk?d.dias+' dias':'—',d.rdap?.fim?'Registro.br · '+new Date(d.rdap.fim).toLocaleDateString('pt-BR',{timeZone:'America/Sao_Paulo'}):'Registro.br · alerta em 30 dias'],['Certificado',saudavel(tls)?'Aceito':tls&&salaNivel(tls)==='falha'?'Recusado':'—','Validação TLS · sem data de expiração'],['Páginas',pags.length?pags.filter(x=>x[2]>=200&&x[2]<400&&idadeMin(x[3])<=60).length+' / '+pags.length:'—','HTTP 2xx ou 3xx · última hora']])
 const tabs=n('div',null,'dd-tabs')
 for(const t of ['Visão geral','Arquitetura','Árvore do site','Segurança'])tabs.append(domBotao(t,domAba===t,()=>{domAba=t}))
 tabs.append(button('Sala técnica',()=>irPara('sala')));c.append(tabs)
 if(domAba==='Árvore do site')return domArvore(c,d)
 if(domAba==='Arquitetura'){domMapa(c);domRegistro(c,d);domArvore(c,d);return}
 if(domAba==='Segurança'){
 const g=d.geo,par=n('div',null,'dd-pair')
 pares(bloco(par,'Cabeçalhos HTTPS · raiz'),Object.entries(d.politicas||{}).map(([k,v])=>[k,estado(v?'ok':'atencao',v?'Presente':'Não observado')]))
 const b=bloco(par,'Supabase Auth · 24 h',g?dc(g.em):'Sem leitura')
 pares(b,(g?.auth||[]).map(a=>['HTTP '+a.codigo,num(a.n)]))
 b.append(n('p','Respostas da autenticação do projeto Talent e Back-office. Recusas e limites não comprovam ataque. Sem logs do firewall e da hospedagem para confirmar ataques ou identificar visitantes.','dd-note'))
 c.append(par)
 pares(bloco(c,'Cloudflare · consulta de 28/12/2026','Zona ativa · Free'),[
 ['Proxy','Somente hooks.dassh.com.br. Raiz e www seguem direto para o GitHub Pages.'],
 ['Universal SSL','Ativo · Let’s Encrypt · expiração informada em 10/03/2027. Certificado da Cloudflare, separado do certificado servido pelo GitHub Pages.'],
 ['Tráfego e segurança','A Cloudflare não mede acessos à raiz e ao www nesta configuração. Eventos do firewall indisponíveis na consulta.']
 ])
 tabelaItens(c,'seguranca');return
 }
 domUso(c,d);domRegistro(c,d);tabelaItens(c,'front','DNS, registro e disponibilidade');tabelaItens(c,'seguranca')
}

function domRegistro(c,d){
 const r=d.rdap||{},rede=d.rede||{}
 const dia=x=>x?new Date(x).toLocaleDateString('pt-BR',{timeZone:'America/Sao_Paulo'}):'—'
 const par=n('div',null,'dd-pair')
 const link=n('a','Abrir Registro.br ↗');link.href='https://registro.br/';link.rel='noopener noreferrer';link.target='_blank'
 const reg=bloco(par,'Registro.br · WHOIS / RDAP',link)
 pares(reg,[['Domínio','dassh.com.br'],['Situação',r.ativo==null?'Sem leitura':r.ativo?'Ativo':'Verificar registro'],['Registro',dia(r.registro)],['Última alteração',dia(r.alterado)],['Vencimento',dia(r.fim)],['DNSSEC',r.dnssec==null?'Sem leitura':r.dnssec?'Delegação assinada':'Delegação sem assinatura']])
 reg.append(n('p','Alerta a 30 dias e crítico a 7 dias. Leitura cadastral '+(r.em?dc(r.em):'indisponível')+' BRT. Renovação automática não verificada.','dd-note'))
 const b=bloco(par,'Conectividade HTTPS',rede.em?dc(rede.em)+' BRT':'Aguardando')
 const rows=[['raiz','GitHub Pages · raiz'],['www','www → raiz'],['talent','Supabase · Talent e gestão'],['estudio','Supabase · Estúdio']]
 for(const [k,t] of rows){
 const v=rede[k],old=!rede.em||idadeMin(rede.em)>15
 const x=n('div',null,'dd-rank')
 x.append(n('span',t),estado(!v||old?'neutro':v.ok?'ok':'falha',!v?'Sem leitura':old?'Antiga':v.status?'HTTP '+v.status:'Sem resposta'),n('strong',v?.ms!=null?v.ms+' ms':'—'));b.append(x)
 }
 b.append(n('p','Teste da nuvem até cada destino. 301 indica redirecionamento. 401 confirma que a API respondeu e exigiu credenciais. O teste não verifica uma sessão autenticada.','dd-note'))
 c.append(par)
}
