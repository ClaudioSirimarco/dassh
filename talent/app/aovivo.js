/* Telinha ao vivo do robô: só observação. Abrir, fechar ou perder a rede não muda nada no trabalho dele.
   A imagem vem cifrada e só este aparelho abre: a chave nasce aqui a cada abertura e não é guardada. Contrato: docs/AO-VIVO.md, no repositório do Talent. */
window.TalentAoVivo=(()=>{
 'use strict';
 const RPC='/rest/v1/rpc/talent_ao_vivo',PASSO=900,PARADO=3000,PRAZO=8000,SEGURA_FIM=25000;  // a última tela fica com o resultado até a próxima vaga aparecer (8 a 20 s de pausa entre elas)
 const n=(tag,t,cls)=>{const x=document.createElement(tag);if(t!=null)x.textContent=t;if(cls)x.className=cls;return x;};
 const btn=(t,cls,fn)=>{const b=n('button',t,cls);b.type='button';b.onclick=fn;return b;};
 const por=(el,t)=>{t=String(t??'');if(el.textContent!==t)el.textContent=t;};
 const mostra=(el,sim)=>{if(el.hidden===!!sim)el.hidden=!sim;};
 // Mesma batida para tudo o que se repete. O que estava oculto recomeça ao aparecer, por isso alinha a cada pintura; a entrada da folha, que acontece uma vez só, fica de fora.
 const alinhar=el=>{try{for(const a of el.getAnimations({subtree:true}))if(a.startTime!==0&&a.effect.getTiming().iterations===Infinity)a.startTime=0;}catch(_){}};

 /* ---------- textos (funções puras, testadas em Node) ---------- */
 const FASES=['Abrir','Entrar','Preencher','Revisar','Enviar'];
 const ETAPAS={abrir_vaga:['Abrindo a vaga',0],login:['Entrando na sua conta',1],curriculo:['Anexando o currículo',2],dados_pessoais:['Preenchendo seus dados',2],
  perguntas:['Respondendo às perguntas',2],revisao:['Revisando antes de enviar',3],confirmacao:['Enviando e esperando a confirmação',4]};
 const etapa=e=>ETAPAS[e]||['Trabalhando na vaga',0];
 const FINS={enviada:'Inscrição confirmada pelo site',ensaio:'Ensaio concluído: nada foi enviado',pergunta_pendente:'Faltou uma resposta sua. A vaga está em Fazer',falhou:'Não deu certo desta vez. O robô tenta de novo',
  encerrada:'A vaga não aceita mais inscrição',bloqueado:'O site não deixou continuar. A vaga voltou para a fila',cancelada:'A próxima etapa é com você',interrompida:'A rodada parou no meio. A vaga volta para a fila',sem_sinal:'O robô ficou sem sinal no meio da vaga'};
 const fim=r=>FINS[r]||'O robô terminou esta vaga';
 const DIA=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'}),HORA=new Intl.DateTimeFormat('pt-BR',{timeZone:'America/Sao_Paulo',hour:'2-digit',minute:'2-digit'}),
  CURTA=new Intl.DateTimeFormat('pt-BR',{timeZone:'America/Sao_Paulo',day:'2-digit',month:'2-digit'});
 /** "hoje às 12h25", "amanhã às 9h25", "ontem às 18h40" ou "19/12 às 18h40". */
 function quando(v,agora=Date.now()){
  const d=new Date(v);if(!v||!Number.isFinite(d.getTime()))return '';
  const dia=x=>DIA.format(x),h=HORA.format(d).replace(/^0/,'').replace(':','h'),q=dia(d);
  return (q===dia(agora)?'hoje':q===dia(agora+864e5)?'amanhã':q===dia(agora-864e5)?'ontem':CURTA.format(d))+' às '+h;
 }
 const quem=x=>[x?.empresa,x?.vaga].filter(Boolean).join(' · ')||'Vaga sem nome',maiuscula=t=>t.replace(/^./,c=>c.toUpperCase());
 const rodada=(r,agora)=>quando(r.proxima,agora).replace(' às ',', por volta das ')+'.';
 const proxima=(r,agora)=>r.pausado?'Nenhuma: o robô está pausado.':r.proxima?maiuscula(rodada(r,agora)):'Sem horário marcado.';
 const ultima=(r,agora)=>r.ultima?maiuscula(quando(r.ultima.em,agora))+'. '+fim(r.ultima.resultado)+'.':'Nenhuma atividade registrada ainda.';
 /** Até onde a vaga chegou, para a barra de etapas: só a confirmação do site completa a última. */
 const feitas=u=>u.resultado==='enviada'?FASES.length:u.resultado==='ensaio'?FASES.length-1:etapa(u.etapa)[1];
 /** Linha do Início: [ponto aceso?, texto, rótulo do botão]. */
 function resumo(r,agora){
  const s=r.sessoes?.[0];
  if(s)return [true,'Trabalhando agora: '+etapa(s.etapa)[0].toLowerCase()+(s.empresa?' · '+s.empresa:''),'Ver ao vivo'];
  return [false,!r.pausado&&r.proxima?'Próxima rodada: '+rodada(r,agora):r.ultima?'Última atividade: '+quando(r.ultima.em,agora)+'.':'Nenhuma rodada marcada.','Ver o robô'];
 }

 /* ---------- cifra: ECDH P-256, HKDF e AES-GCM do próprio navegador ---------- */
 const txt=s=>new TextEncoder().encode(s),de64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
 const para64=b=>btoa(String.fromCharCode(...new Uint8Array(b)));
 const EC={name:'ECDH',namedCurve:'P-256'};
 function uuid(){if(crypto.randomUUID)return crypto.randomUUID();const b=crypto.getRandomValues(new Uint8Array(16));b[6]=b[6]&15|64;b[8]=b[8]&63|128;const h=[...b].map(x=>x.toString(16).padStart(2,'0')).join('');return [h.slice(0,8),h.slice(8,12),h.slice(12,16),h.slice(16,20),h.slice(20)].join('-');}
 async function novoAparelho(){const par=await crypto.subtle.generateKey(EC,false,['deriveBits']);return {id:uuid(),segredo:par.privateKey,chave:para64(await crypto.subtle.exportKey('raw',par.publicKey))};}
 async function chaveDaVaga(ap,im){
  const robo=await crypto.subtle.importKey('raw',de64(im.chave_robo),EC,false,[]),comum=await crypto.subtle.deriveBits({name:'ECDH',public:robo},ap.segredo,256);
  const base=await crypto.subtle.importKey('raw',comum,'HKDF',false,['deriveKey']);
  const k=await crypto.subtle.deriveKey({name:'HKDF',hash:'SHA-256',salt:txt(ap.id),info:txt('dassh-ao-vivo-v1|'+im.sessao)},base,{name:'AES-GCM',length:256},false,['decrypt']);
  return crypto.subtle.importKey('raw',await crypto.subtle.decrypt({name:'AES-GCM',iv:new Uint8Array(12),additionalData:txt('chave')},k,de64(im.embrulho)),'AES-GCM',false,['decrypt']);
 }
 async function abrirImagem(chave,im){
  const iv=new Uint8Array(12);new DataView(iv.buffer).setUint32(8,im.ordem);
  const b=new Uint8Array(await crypto.subtle.decrypt({name:'AES-GCM',iv,additionalData:txt(im.sessao+'|quadro|'+im.ordem)},chave,de64(im.dado))),t=b[0]<<8|b[1];
  const cab=JSON.parse(new TextDecoder().decode(b.subarray(2,2+t))),foto=b.subarray(2+t);
  if(foto[0]!==0xff||foto[1]!==0xd8)throw Error('imagem');
  return {cab,foto};
 }
 const comPrazo=(p,ms)=>new Promise((ok,erro)=>{const t=setTimeout(()=>erro(Error('Sem resposta do servidor.')),ms);p.then(v=>{clearTimeout(t);ok(v);},e=>{clearTimeout(t);erro(e);});});

 /* ---------- a folha ---------- */
 const LUPA='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zM15.4 15.4 20 20M7.8 10.5h5.4"/><path class="mais" d="M10.5 7.8v5.4"/></svg>';
 let aberta=null,naLinha=null;
 function abrir(ctx){
  if(aberta)return aberta.d;
  const d=n('dialog',null,'ficha av');d.setAttribute('aria-labelledby','av-tit');
  d.innerHTML='<div class="ficha-pega" aria-hidden="true"></div>'+
   '<header class="av-topo"><img class="pulsa" src="../marca/simbolo.svg" alt="" width="36" height="36"><div><h2 id="av-tit">Robô ao vivo</h2><p class="faint small" role="status" aria-live="polite" data-a="etapa"></p></div><button type="button" class="ficha-fechar" aria-label="Fechar">✕</button></header>'+
   '<div class="av-corpo"><div class="av-outras" data-a="outras" hidden></div>'+
   '<div class="av-tela" data-a="tela"><div class="esq" data-a="esq"></div><div class="av-rola"><img data-a="img" alt="Tela do robô" hidden></div><div class="av-aviso" data-a="aviso" hidden><b data-a="aviso-t"></b><span data-a="aviso-s"></span></div><p class="av-faixa" data-a="faixa" hidden></p><button type="button" class="av-lupa" data-a="lupa" aria-pressed="false" aria-label="Ampliar a imagem" hidden>'+LUPA+'</button></div>'+
   '<ol class="av-fases" data-a="fases" aria-hidden="true">'+FASES.map(f=>'<li><i></i>'+f+'</li>').join('')+'</ol>'+
   '<div class="av-vaga"><b data-a="empresa"></b><span data-a="vaga"></span><span class="tag" data-a="ensaio" hidden>Ensaio: nada é enviado</span></div>'+
   '<dl class="av-parado" data-a="parado" hidden><div><dt>Última atividade</dt><dd><b data-a="ultima-v"></b><span data-a="ultima"></span></dd></div><div><dt>Próxima rodada</dt><dd data-a="proxima"></dd></div></dl>'+
   '<div class="av-espera" data-a="espera" hidden><b data-a="espera-t"></b></div>'+
   '<div class="av-erro" data-a="erro" hidden><span data-a="erro-t"></span></div></div>'+
   '<footer class="av-pe faint small" data-a="pe">Você só observa. O robô trabalha igual com esta tela aberta ou fechada.</footer>';
  document.body.append(d);
  const q=k=>d.querySelector('[data-a="'+k+'"]'),e={};for(const x of d.querySelectorAll('[data-a]'))e[x.dataset.a]=x;
  const tentar=btn('Tentar de novo','btn ink',()=>{falhas=0;ja();});e.erro.append(tentar);
  e.espera.append(btn('Resolver','btn ink',()=>{fechar();ctx.ir('#fazer');if(!document.body.classList.contains('mobile-product'))document.getElementById('fazer')?.scrollIntoView();}));
  let ap=null,vivo=true,timer=0,volta=0,falhas=0,cegas=0,chaves={},tem={sessao:null,ordem:0},url='',escolhida=null,atual=null,acabou=null,ultimo=null;

  function zoom(sim){e.tela.dataset.zoom=sim?'1':'';e.lupa.setAttribute('aria-pressed',String(sim));e.lupa.setAttribute('aria-label',sim?'Reduzir a imagem':'Ampliar a imagem');const c=e.img.parentNode;c.scrollTo(sim?(c.scrollWidth-c.clientWidth)/2:0,0);}  // o conteúdo dos portais fica no meio da página
  e.lupa.onclick=e.img.onclick=()=>zoom(e.tela.dataset.zoom!=='1');
  function limparImagem(){mostra(e.img,false);mostra(e.lupa,false);zoom(false);e.img.removeAttribute('src');if(url){URL.revokeObjectURL(url);url='';}}
  function aviso(t,s){mostra(e.aviso,!!t);por(e['aviso-t'],t);por(e['aviso-s'],s);}
  function erro(t){mostra(e.erro,!!t);por(e['erro-t'],t);}
  function fases(i,agora){[...e.fases.children].forEach((li,k)=>{const f=k<i?'feita':agora&&k===i?'agora':'';if((li.dataset.f||'')!==f)li.dataset.f=f;});}

  function pintar(r){
   const s=(r.sessoes||[]).find(x=>x.id===escolhida)||r.sessoes?.[0]||null;ultimo=r;naLinha?.(r);
   if(s&&s.id!==atual){atual=s.id;acabou=null;cegas=0;if(tem.sessao!==s.id){limparImagem();tem={sessao:null,ordem:0};}}
   if(!s&&atual&&!acabou&&r.ultima?.id===atual)acabou={em:Date.now(),texto:fim(r.ultima.resultado)};
   const mostrandoFim=!s&&acabou&&Date.now()-acabou.em<SEGURA_FIM&&(!!url||r.imagem?.sessao===atual);
   if(!s&&!mostrandoFim&&atual){atual=null;acabou=null;limparImagem();tem={sessao:null,ordem:0};}
   d.dataset.estado=s?'vivo':mostrandoFim?'fim':'parado';
   mostra(e.parado,!s&&!mostrandoFim);mostra(e.tela,!!s||mostrandoFim);mostra(e.fases,!!s||mostrandoFim);mostra(e.faixa,mostrandoFim);
   const v=s||(mostrandoFim?r.ultima:null);
   por(e.empresa,v?v.empresa||'Empresa não informada':'');por(e.vaga,v?v.vaga||'Vaga não informada':'');mostra(e.empresa.parentNode,!!v);mostra(e.ensaio,!!v?.ensaio);
   if(s){
    const [t,i]=etapa(s.etapa),coberta=s.coberta||s.etapa==='login';por(e.etapa,t);fases(i,true);
    if(coberta){limparImagem();tem={sessao:null,ordem:0};}
    aviso(coberta?'Tela coberta':'',coberta?'Aqui o site pede senha ou código, e isso nunca aparece na telinha.':'');
    mostra(e.esq,!coberta&&!url);
   }else if(mostrandoFim){por(e.etapa,'Terminou esta vaga');por(e.faixa,acabou.texto);e.faixa.dataset.bom=/^(enviada|ensaio)$/.test(r.ultima?.resultado)?'1':'';aviso('');mostra(e.esq,!url);fases(feitas(r.ultima||{}),false);}
   else{
    por(e.etapa,r.pausado?'Pausado':'Parado agora');
    mostra(e['ultima-v'],!!r.ultima);por(e['ultima-v'],r.ultima?quem(r.ultima):'');por(e.ultima,ultima(r));por(e.proxima,proxima(r));
   }
   const pede=!s&&!mostrandoFim&&ctx.textoEspera?.()||'';mostra(e.espera,!!pede);por(e['espera-t'],pede);
   const varias=(r.sessoes||[]).length>1;mostra(e.outras,varias);
   if(varias){const sig=JSON.stringify([r.sessoes.map(x=>[x.id,x.empresa]),s?.id]);if(e.outras.dataset.sig!==sig){e.outras.dataset.sig=sig;e.outras.classList.toggle('muitas',r.sessoes.length>3);
    e.outras.replaceChildren(...r.sessoes.map((x,k)=>{const b=btn(x.empresa||'Vaga '+(k+1),'chip',()=>{escolhida=x.id;tem={sessao:null,ordem:0};pintar(ultimo);ja();});b.setAttribute('aria-pressed',String(x.id===s?.id));return b;}));}}
   if(r.cheio)aviso('Já há 4 aparelhos olhando','Feche a telinha em um deles para ver a imagem aqui. A etapa continua aparecendo.');
   alinhar(d);
  }
  async function receber(r,g){
   const im=r.imagem;if(!im||!im.embrulho||d.dataset.estado==='parado'||im.sessao!==atual||!e.aviso.hidden)return;
   try{
    chaves[im.sessao]=chaves[im.sessao]||await chaveDaVaga(ap,im);
    const {cab,foto}=await abrirImagem(chaves[im.sessao],im),nova=URL.createObjectURL(new Blob([foto],{type:'image/jpeg'})),pronta=new Image();pronta.src=nova;
    try{await pronta.decode();}catch(_){URL.revokeObjectURL(nova);throw Error('imagem');}
    if(g!==volta||!vivo||im.sessao!==atual||!e.aviso.hidden){URL.revokeObjectURL(nova);return;}
    const velha=url;url=nova;tem={sessao:im.sessao,ordem:im.ordem};cegas=0;
    if(cab.w>0&&cab.h>0){e.tela.style.setProperty('--av-prop',cab.w+'/'+cab.h);e.tela.style.setProperty('--av-larg',String(cab.w));}
    e.img.src=nova;e.img.alt='Tela do robô'+(cab.site?' em '+cab.site:'');mostra(e.img,true);mostra(e.lupa,true);mostra(e.esq,false);if(velha)setTimeout(()=>URL.revokeObjectURL(velha),500);
   }catch(_){delete chaves[im.sessao];if(++cegas>=4)erro('Não deu para abrir a imagem neste aparelho. O robô segue trabalhando.');}
  }
  async function consultar(){
   const g=++volta;clearTimeout(timer);let espera=PASSO;
   if(!vivo)return;
   if(document.hidden)return;  // em segundo plano para de olhar; o robô deixa de fotografar em 15 segundos
   try{
    ap=ap||await novoAparelho();
    const r=await comPrazo(ctx.api('POST',RPC,{p_olho:ap.id,p_chave:ap.chave,p_transmissao:tem.sessao||escolhida,p_desde:tem.sessao?tem.ordem:0}),PRAZO);
    if(g!==volta||!vivo)return;
    if(falhas||!e.erro.hidden)erro('');falhas=0;d.removeAttribute('aria-busy');pintar(r);await receber(r,g);
    if(!r.sessoes?.length&&d.dataset.estado!=='fim')espera=PARADO;
   }catch(x){
    if(g!==volta||!vivo)return;
    falhas++;espera=Math.min(PASSO*2**falhas,15000);
    if(x?.status===404){erro('A telinha ainda não foi ligada no servidor.');return;}
    if(falhas>=2)erro('Sem conexão agora. O robô não depende disso e segue trabalhando.');
   }
   if(g===volta&&vivo)timer=setTimeout(consultar,espera);
  }
  const ja=()=>{consultar();};
  // Parou de olhar: o robô deixa de fotografar na hora. Se o aviso não sair, o banco percebe em 15 segundos.
  const parou=()=>{if(ap)ctx.api('POST',RPC,{p_olho:ap.id,p_chave:''}).catch(()=>{});};
  const visivel=()=>{if(document.hidden)parou();else ja();};
  function fechar(){
   if(!vivo)return;vivo=false;volta++;parou();clearTimeout(timer);document.removeEventListener('visibilitychange',visivel);ap=null;chaves={};aberta=null;
   if(matchMedia('(prefers-reduced-motion: reduce)').matches){d.close();return;}
   d.classList.add('saindo');setTimeout(()=>{if(d.open)d.close();},240);
  }
  d.addEventListener('close',()=>{if(vivo)fechar();limparImagem();d.remove();},{once:true});
  d.addEventListener('cancel',x=>{x.preventDefault();fechar();});
  d.addEventListener('click',x=>{if(x.target===d)fechar();});
  d.querySelector('.ficha-fechar').onclick=fechar;
  document.addEventListener('visibilitychange',visivel);
  aberta={d,fechar};
  d.setAttribute('aria-busy','true');d.dataset.estado='abrindo';por(e.etapa,'Procurando o robô…');mostra(e.empresa.parentNode,false);
  d.showModal();d.querySelector('.ficha-fechar').focus({preventScroll:true});alinhar(d);ja();
  return d;
 }

 /* ---------- a linha no Início ---------- */
 function linha(ctx){
  const el=n('div',null,'av-linha'),ponto=n('i'),t=n('span',''),b=btn('Ver o robô','btn peq',()=>abrir(ctx));let em=0,lendo=false,desligada=false;
  el.hidden=true;el.append(ponto,t,b);
  const mostrar=naLinha=r=>{  // a telinha aberta também atualiza esta linha
   em=Date.now();if(!r?.robo){el.hidden=true;return;}
   const [aceso,texto,rot]=resumo(r);por(t,texto);por(b,rot);b.classList.toggle('ink',aceso);el.hidden=false;el.dataset.vivo=aceso?'1':'';alinhar(el);
  };
  return {el,async pintar(){
   alinhar(el);  // voltar ao Início também recomeça a animação do ponto
   if(desligada||lendo||document.hidden||Date.now()-em<12000)return;
   lendo=true;em=Date.now();
   try{
    mostrar(await comPrazo(ctx.api('POST',RPC,{}),PRAZO));
   }catch(x){if(x?.status===404){desligada=true;el.hidden=true;}}  // servidor ainda sem a telinha: o Início fica como era
   finally{lendo=false;}
  }};
 }
 return {abrir,linha,fechar:()=>aberta?.fechar(),puras:{etapa,fim,quando,proxima,ultima,feitas,resumo,FASES}};
})();
