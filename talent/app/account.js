/* DASSH Talent — conta, assinatura e inventário de conexões, sem segredos. */
window.TalentAccount=(()=>{
 const n=(t,v,c)=>{const e=document.createElement(t);if(v!=null)e.textContent=v;if(c)e.className=c;return e};
 const labels={nao_informado:'Não informado',tenho_conta:'Já tenho conta',preciso_criar:'Preciso criar conta',nao_utilizar:'Não utilizar'};
 /* Plano: o que a conta tem hoje e os níveis. Quem limita é o banco (talent_meu_plano); aqui só se mostra. */
 const porDia=v=>v==null?'Inscrições sem limite por dia':'Até '+v+' inscrições por dia';
 const robos=v=>v===1?'1 robô por vez':v+' robôs ao mesmo tempo';
 async function billing(host,session,api,pilot){
  const card=n('section',null,'card tb-plano'),lista=n('section',null,'card tb-niveis');let g=0;
  card.setAttribute('aria-busy','true');host.append(card);
  async function ler(){
   const vez=++g;const ui=window.TalentPilot.ui,q=ui.esqueleto(2,44);card.replaceChildren(q);ui.alinhar(q);card.setAttribute('aria-busy','true');lista.remove();
   let d;
   try{d=await api('POST','/rest/v1/rpc/talent_meu_plano',{},session.access_token);if(!d||!Array.isArray(d.planos))throw Error();}
   catch{
    if(vez!==g||!card.isConnected)return;
    const t=n('p','Não foi possível carregar o seu plano. Confira a internet.'),b=n('button','Tentar de novo','btn');t.setAttribute('role','alert');b.type='button';b.onclick=ler;
    card.replaceChildren(t,b);card.removeAttribute('aria-busy');return;
   }
   if(vez!==g||!card.isConnected)return;
   card.removeAttribute('aria-busy');const p=d.plano;
   if(!p){card.replaceChildren(n('h2',pilot?'Acesso antecipado':'Sem assinatura ativa'),n('p',pilot?'Sua conta entrou por convite. Você se inscreve no site de cada vaga e acompanha aqui.':'Sem assinatura, o robô não faz inscrições. O Match e as suas vagas continuam aqui.','faint'));}
   else{
    const topo=n('div',null,'tb-topo');topo.append(n('h2','Plano '+p.nome),n('span','Ativo','tag avancou'));
    const uso=n('p',null,'tb-uso');uso.append(n('b',d.hoje),document.createTextNode(p.inscricoes_por_dia==null?(d.hoje===1?' inscrição do robô hoje':' inscrições do robô hoje'):' de '+p.inscricoes_por_dia+' inscrições do robô hoje'));
    card.replaceChildren(topo,uso);
    if(p.inscricoes_por_dia!=null){const b=n('div',null,'tb-barra'),f=n('i');f.style.width=Math.min(100,100*d.hoje/p.inscricoes_por_dia)+'%';b.append(f);card.append(b);}
    const inclui=n('ul',null,'tb-inclui');for(const t of [porDia(p.inscricoes_por_dia),p.robos>1?'Até '+robos(p.robos)+', um em cada site':robos(p.robos),d.ate?'Vale até '+new Date(d.ate).toLocaleDateString('pt-BR'):'Sem data de término'])inclui.append(n('li',t));card.append(inclui);
   }
   if(pilot)return;
   lista.replaceChildren(n('h2','Planos'));
   for(const x of d.planos){
    const l=n('div',null,'tb-nivel'),e=n('div');e.append(n('b',x.nome),n('span',porDia(x.inscricoes_por_dia),'small faint'));l.append(e);
    if(p&&p.codigo===x.codigo){l.dataset.atual='1';l.append(n('span','Seu plano','tag avancou'));}
    if(x.robos_max>1)e.append(n('span','Adicional Paralelo: de 2 a '+x.robos_max+' robôs ao mesmo tempo, um em cada site','small faint'));
    lista.append(l);
   }
   card.after(lista);
  }
  await ler();
 }
 // Apenas o estado do teste fica no app. O login continua no ambiente do operador.
 const dotPath='/rest/v1/rpc/talent_dot_acesso';
 const results={
   sem_teste:'Acesso ainda não testado.',aguardando:'Aguardando o DOT',verificando:'O DOT iniciou o teste',
   sessao_ativa:'O DOT encontrou uma sessão aberta.',login_salvo:'O DOT entrou com o login salvo.',
   login_necessario:'Entre no portal pelo ambiente do DOT e tente de novo.',
   acao_pessoal:'O portal pediu sua confirmação no ambiente do DOT.',
   conta_divergente:'A conta aberta não corresponde ao titular. Teste interrompido.',
   indisponivel:'O DOT não conseguiu conferir o acesso.',cancelado:'Teste cancelado.',expirado:'O prazo do teste terminou.'
 };
 const stamp=value=>new Date(value).toLocaleString('pt-BR',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'});
 function testPanel(item,p,initial,request,live,canTest,summary){
   const box=n('div',null,'ta-test'),status=n('p',null,'small'),notice=n('p','','small faint');
   const run=n('button','','btn peq'),refresh=n('button','Atualizar','btn peq'),copy=n('button','Copiar instrução para o DOT','btn peq');
   const controls=n('div',null,'ta-test-actions'),feedback=n('p','','small');
   let value=initial,working=false,retry=null;
   run.type=refresh.type=copy.type='button';
   status.setAttribute('role','status');feedback.setAttribute('role','status');
   controls.append(copy,refresh,run);
   box.append(n('strong','Teste de acesso pelo DOT'),status,notice,controls,feedback);item.append(box);
   const pending=()=>['aguardando','verificando'].includes(value.estado);
   function show(){
    const active=pending();
    const label={aguardando:'Teste pendente',verificando:'Em verificação',sessao_ativa:'Sessão verificada',login_salvo:'Login verificado',acao_pessoal:'Requer sua ação',conta_divergente:'Verifique a conta',login_necessario:'Login necessário'};
    summary(label[value.estado]||'');
    box.hidden=!active&&!canTest()&&!value.teste_id&&!value.ultimo_envio_com_prova;
    status.textContent=results[value.estado]||'Resultado indisponível.';
    if(active)status.textContent+=' · até '+stamp(value.expira_em);
    else if(value.verificado_em)status.textContent+=' '+stamp(value.verificado_em);
    notice.textContent=active?(value.estado==='aguardando'?'Copie a instrução e cole na conversa do DOT que já usa sua conta. O teste só começa quando ele buscar o pedido.':'Você pode cancelar a verificação. O cancelamento não encerra uma sessão já aberta no portal.'):
      (canTest()?'Confere a sessão ou o login salvo no ambiente do DOT. Não envia candidatura.':'Para testar, salve a opção “Já tenho conta”.');
    if(value.ultimo_envio_com_prova)notice.append(n('span','Comprovante de envio registrado em '+stamp(value.ultimo_envio_com_prova)+'.','ta-proof'));
    run.classList.toggle("ta-start",!active);run.hidden=!active&&!canTest();run.disabled=working;
    run.textContent=active?'Cancelar teste':'Testar acesso';
    refresh.hidden=!active;copy.hidden=value.estado!=='aguardando';
    refresh.disabled=copy.disabled=working;
   }
   async function change(action){
    if(!live()||working)return;
    if(action==='testar'){
      if(!canTest()||!confirm('Autorizar uma única verificação na '+p.nome+' por até 2 horas? O DOT pode usar o acesso já salvo no ambiente dele. Não autoriza cadastro, alterações nem candidaturas.'))return;
      retry=retry||crypto.randomUUID();
    }
    const id=action==='testar'?retry:value.teste_id;
    working=true;feedback.textContent='Conferindo…';show();
    try{
     const read=()=>request('POST',dotPath,{});
     let rows;
     try{rows=await (action==='listar'?read():request('POST',dotPath,{p_acao:action,p_portal:p.codigo,p_id:id}));}
     catch(e){if(action==='listar')throw e;rows=await read();}
     const next=rows.find(t=>t.portal_codigo===p.codigo);
     if(!next||!Object.hasOwn(results,next.estado))throw Error();
     value=next;
     if((action==='testar'&&value.teste_id!==id&&!pending())||(action==='cancelar'&&value.teste_id===id&&pending()))throw Error();
     retry=null;feedback.textContent='';
    }catch{feedback.textContent='Não foi possível confirmar. Reabra o cofre antes de tentar de novo.';}
    finally{working=false;show();}
   }
   run.onclick=()=>change(pending()?'cancelar':'testar');
   refresh.onclick=()=>change('listar');
   copy.onclick=async()=>{
    if(!live()||working||value.estado!=='aguardando')return;
    const message='DOT, confira apenas o acesso salvo a '+p.nome+' no seu ambiente. Use o procedimento docs/DOT-ACESSO.md do repositório privado ClaudioSirimarco/DASSH-talent para o pedido '+value.teste_id+'. Confirme que o pedido continua válido antes de acessar o portal. Registre o resultado. Não envie candidatura, não altere a conta nem revele credenciais.';
    try{await navigator.clipboard.writeText(message);feedback.textContent='Copiado. Cole na conversa do DOT.';}
    catch{feedback.textContent=message;}
   };
   show();
   return ()=>{if(pending()&&!canTest())change('listar');else show();};
 }
 function mount(host,session,api,pilot){
  const card=n('section',null,'card ta-account');
  host.append(card);
  let stopped=false,epoch=0,timer=null,deadline=0;
  const active=()=>!stopped&&card.isConnected;
  const lock=(reason='')=>{
    clearTimeout(timer);deadline=0;epoch++;
    if(!active())return;
    const security=n('div',null,'ta-security');
    card.replaceChildren(security);
    if(reason)card.prepend(n('p',reason,'small'));
    const current=epoch;
    window.TalentMfa.mount(security,session,api,false,ok=>{
      if(ok&&active()&&epoch===current&&!document.hidden)openVault();
    });
  };
  const hide=()=>{if(deadline)lock('Cofre bloqueado para sua segurança.');};
  const visibility=()=>{if(document.hidden)hide();};
  document.addEventListener('visibilitychange',visibility);
  window.addEventListener('pagehide',hide);
  lock();
  return ()=>{
    stopped=true;epoch++;clearTimeout(timer);
    document.removeEventListener('visibilitychange',visibility);
    window.removeEventListener('pagehide',hide);
    card.replaceChildren();
  };
  async function openVault(){
   const current=++epoch;
   deadline=Date.now()+240000;
   timer=setTimeout(()=>lock('Acesso encerrado. Confirme outro código para continuar.'),240000);
   const live=()=>active()&&current===epoch&&Date.now()<deadline&&Date.now()<session.expira&&!document.hidden;
   const request=async(m,u,b,e)=>{
     if(!live())throw Error();
     const result=await api(m,u,b,session.access_token,e);
     if(!live())throw Error();
     return result;
   };
   card.replaceChildren(n('p','Verificando acesso…'));
   try{
    if(await request('POST','/rest/v1/rpc/talent_cofre_aberto',{})!==true)throw Error();
    const [portals,events,requests,tests]=await Promise.all([
     request('GET','/rest/v1/talent_portais_catalogo?select=codigo,nome,site&ativo=eq.true&order=nome'),
     request('GET','/rest/v1/talent_portal_intencoes?select=portal_codigo,intencao,evento_id,criado_em&order=criado_em.desc,evento_id.desc&limit=1000'),
     request('POST','/rest/v1/rpc/talent_vault_solicitacoes_atuais',{}),
     pilot?[]:request('POST',dotPath,{}).catch(()=>null)
    ]);
    if(!live()||![portals,events,requests].every(Array.isArray))throw Error();
    const list=n('div',null,'ta-portals'),close=n('button','Bloquear','btn ink');
    close.type='button';close.onclick=()=>lock();
    const top=n('div',null,'ta-portal-head');top.append(n('strong','Meus portais'),close);
    card.replaceChildren(top,n('p','Acesso por até 4 minutos. Ao sair desta tela, o cofre será bloqueado.','small faint'),
      n('p',pilot?'Gerencie suas solicitações de conexão.':'Escolha um portal para conferir o acesso que o DOT já usa. As senhas ficam fora do DASSH.','small'),list);
   const latest=new Map();for(const e of events)if(!latest.has(e.portal_codigo))latest.set(e.portal_codigo,e);
   const pending=new Map((Array.isArray(requests)?requests:[]).map(e=>[e.portal_codigo,e.acao]));

   for(const p of portals){
    const item=n('details',null,'ta-portal'),head=n('summary',null,'ta-portal-head'),name=n('strong',p.nome),state=n('span','Não conectado','faint small');
    head.append(name,state);item.append(head);
    if(/^https:\/\//i.test(p.site)){const a=n('a','Site do portal','small');a.href=p.site;a.target='_blank';a.rel='noopener noreferrer';item.append(a);}
    const label=n('label','Situação da conta','ta-label'),select=n('select',null,'campo'),saved=n('p','','small faint'),button=n('button','Salvar','btn peq');
    button.type='button';for(const [v,t] of Object.entries(labels)){const o=n('option',t);o.value=v;select.append(o);}
    let current=latest.get(p.codigo)?.intencao||'nao_informado',retry=null,busy=false;select.value=current;button.disabled=true;
    let paintTest=null;
    select.onchange=()=>{button.disabled=busy||select.value===current;renderVault();paintTest?.();};
    saved.setAttribute('role','status');button.onclick=async()=>{
     if(!live()||busy||vbusy||select.value===current)return;
     const value=select.value;if(!retry||retry.value!==value)retry={value,id:crypto.randomUUID()};
     busy=true;button.disabled=true;select.disabled=true;saved.textContent='Salvando…';
     try{
      let rows;const payload={evento_id:retry.id,portal_codigo:p.codigo,intencao:value};
      try{rows=await request('POST','/rest/v1/talent_portal_intencoes',payload,{Prefer:'return=representation'});}
      catch(e){rows=await request('GET','/rest/v1/talent_portal_intencoes?select=evento_id,portal_codigo,intencao&evento_id=eq.'+retry.id);if(!rows?.length)throw e;}
      if(!rows?.some(r=>r.evento_id===retry.id&&r.portal_codigo===p.codigo&&r.intencao===value))throw Error();
      current=value;retry=null;saved.textContent='Preferência registrada. Nenhuma credencial enviada.';renderVault();
     }catch(e){saved.textContent='Não foi possível confirmar a gravação.';}finally{busy=false;select.disabled=false;button.disabled=select.value===current;renderVault();paintTest?.();}
    };
    label.append(select);const row=n('div',null,'ta-portal-row');row.append(label,button);item.append(row,saved);
    const vstatus=n('p','','faint small'),vbutton=n('button','','btn peq'),vmsg=n('p','','small faint');
    vstatus.setAttribute('role','status');vmsg.setAttribute('role','status');vbutton.type='button';
    let vaultAction=pending.get(p.codigo)||null,vbusy=false,vretry=null,testLabel='';
    function renderVault(){
     const active=vaultAction==='solicitar_conexao'||vaultAction==='solicitar_cadastro';
     if(!Array.isArray(requests)){vstatus.textContent='Solicitações indisponíveis. Reabra o Perfil.';vbutton.hidden=true;return;}
     vstatus.textContent=active?(vaultAction==='solicitar_conexao'?'Conexão solicitada':'Cadastro solicitado')+' · aguardando integração.':vaultAction==='cancelar_solicitacao'?'Solicitação cancelada.':'Nenhuma solicitação de conexão.';
     state.textContent=testLabel||(active&&current==='tenho_conta'&&paintTest?'Teste disponível':active?'Solicitação pendente':labels[current]);
     vbutton.hidden=!active&&!['tenho_conta','preciso_criar'].includes(current);
     vbutton.textContent=active?'Cancelar solicitação':current==='tenho_conta'?'Solicitar conexão':'Solicitar cadastro';
     vbutton.disabled=vbusy||busy||select.value!==current;
    }
    vbutton.onclick=async()=>{
     if(vbusy||!live())return;
     const active=vaultAction==='solicitar_conexao'||vaultAction==='solicitar_cadastro';
     const acao=active?'cancelar_solicitacao':current==='tenho_conta'?'solicitar_conexao':current==='preciso_criar'?'solicitar_cadastro':null;
     if(!acao||busy||select.value!==current)return;
     if(!active&&!confirm('Registrar solicitação para '+p.nome+'? Nenhuma senha será coletada, nenhuma conta criada e nenhuma candidatura autorizada agora.'))return;
     if(!vretry||vretry.acao!==acao)vretry={acao,id:crypto.randomUUID()};
     vbusy=true;select.disabled=true;renderVault();vmsg.textContent='Registrando…';
     try{
      const payload={evento_id:vretry.id,portal_codigo:p.codigo,acao};
      let rows;
      try{rows=await request('POST','/rest/v1/talent_vault_solicitacoes',payload,{Prefer:'return=representation'});}
      catch(e){rows=await request('GET','/rest/v1/talent_vault_solicitacoes?select=evento_id,portal_codigo,acao&evento_id=eq.'+vretry.id);if(!rows?.length)throw e;}
      if(!rows?.some(r=>r.evento_id===vretry.id&&r.portal_codigo===p.codigo&&r.acao===acao))throw Error();
      const latestRequests=await request('POST','/rest/v1/rpc/talent_vault_solicitacoes_atuais',{});
      if(!Array.isArray(latestRequests))throw Error();
      vaultAction=latestRequests.find(r=>r.portal_codigo===p.codigo)?.acao||null;
      vretry=null;vmsg.textContent=vaultAction===acao?(active?'Cancelamento registrado.':'Solicitação registrada. Nenhuma credencial enviada.'):'Estado atualizado; outra solicitação mais recente consta na conta.';
     }catch(e){vmsg.textContent='Não foi possível confirmar o estado. Reabra o Perfil ou tente novamente.';}
     finally{vbusy=false;select.disabled=false;renderVault();}
    };
    const test=Array.isArray(tests)&&tests.find(t=>t.portal_codigo===p.codigo);
    if(test){
     paintTest=testPanel(item,p,test,request,live,()=>current==='tenho_conta'&&select.value===current&&!busy,label=>{testLabel=label;renderVault();});
     if(vaultAction==='solicitar_conexao'&&current==='tenho_conta'||['aguardando','verificando'].includes(test.estado))item.open=true;
    }
    else if(tests===null)item.append(n('p','Teste de acesso indisponível no momento.','small faint'));
    const more=n('details',null,'ta-other');
    more.append(n('summary','Solicitações de conexão'),vstatus,vbutton,vmsg);item.append(more);renderVault();list.append(item);
   }
   if(!portals.length)list.append(n('p','Nenhum portal disponível.','faint'));
   }catch(e){if(active()&&epoch===current)lock('Não foi possível abrir o cofre. Tente novamente com um código novo.');}
  }
 }
 return {mount,billing};
})();
