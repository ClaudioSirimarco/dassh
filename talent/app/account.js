/* DASSH Talent — conta, assinatura e inventário de conexões, sem segredos. */
window.TalentAccount=(()=>{
 const n=(t,v,c)=>{const e=document.createElement(t);if(v!=null)e.textContent=v;if(c)e.className=c;return e};
 const labels={nao_informado:'Não informado',tenho_conta:'Já tenho conta',preciso_criar:'Preciso criar conta',nao_utilizar:'Não utilizar'};
 const plans={pendente:'Pendente',ativa:'Ativa',suspensa:'Suspensa',cancelada:'Cancelada',expirada:'Expirada'};
 async function mount(host,session,api,pilot){
  const card=n('section',null,'card ta-account'),title=n('h2','Conta e assinatura'),billing=n('p','Consultando…','faint');
  const connections=n('h2','Cofre e conexões'),info=n('p','Informe quais portais utiliza e solicite a preparação da conexão ou do cadastro. Nenhuma senha será solicitada nesta etapa. Solicitar não conecta contas nem autoriza candidaturas.','faint small');
  const list=n('div',null,'ta-portals');card.append(title,billing,connections,info,list);host.append(card);
  const request=(m,u,b,e)=>api(m,u,b,session.access_token,e);
  try{
   const [sub,portals,events,requests,mfa,budget]=await Promise.all([
    request('GET','/rest/v1/talent_assinaturas?select=plano_codigo,status,periodo_fim&limit=1'),
    request('GET','/rest/v1/talent_portais_catalogo?select=codigo,nome,site&ativo=eq.true&order=nome'),
    request('GET','/rest/v1/talent_portal_intencoes?select=portal_codigo,intencao,evento_id,criado_em&order=criado_em.desc,evento_id.desc&limit=1000'),
    request('POST','/rest/v1/rpc/talent_vault_solicitacoes_atuais',{}).catch(()=>null),
    request('POST','/rest/v1/rpc/talent_vault_mfa_verificada',{}).catch(()=>false),
    request('POST','/rest/v1/rpc/talent_finops_orcamento_atual',{}).catch(()=>null)
   ]);
   if(!card.isConnected)return;if(!Array.isArray(sub)||!Array.isArray(portals)||!Array.isArray(events))throw Error();
   const s=sub[0];billing.textContent=s?'Status registrado: '+(plans[s.status]||'A verificar')+(s.periodo_fim?' · período até '+new Date(s.periodo_fim).toLocaleDateString('pt-BR'):'')+'. Cobrança ainda não integrada.':pilot?'Acesso antecipado por convite. Nenhuma assinatura paga registrada.':'Acesso existente. Nenhuma assinatura paga registrada.';
   const budgetText=n('p',!Array.isArray(budget)?'Orçamento de execução indisponível.':budget.length?'Orçamento interno: '+(budget[0].ativo?'ativo':'inativo')+' · mês UTC '+budget[0].mes.slice(0,7)+'. Não corresponde a cobrança.':'Nenhum orçamento de execução configurado. Não há cobrança ativada.','faint small');billing.after(budgetText);
   const latest=new Map();for(const e of events)if(!latest.has(e.portal_codigo))latest.set(e.portal_codigo,e);
   const pending=new Map((Array.isArray(requests)?requests:[]).map(e=>[e.portal_codigo,e.acao]));
   let unlocked=mfa===true;const renderers=[];
   const security=n('div',null,'ta-security');list.before(security);
   window.TalentMfa.mount(security,session,api,unlocked,ok=>{unlocked=ok===true;for(const render of renderers)render();});
   for(const p of portals){
    const item=n('article',null,'ta-portal'),head=n('div',null,'ta-portal-head'),name=n('strong',p.nome),state=n('span','Não conectado','faint small');
    head.append(name,state);item.append(head);
    if(/^https:\/\//i.test(p.site)){const a=n('a','Site do portal','small');a.href=p.site;a.target='_blank';a.rel='noopener noreferrer';item.append(a);}
    const label=n('label','Situação da conta','ta-label'),select=n('select',null,'campo'),saved=n('p','','small faint'),button=n('button','Salvar','btn peq');
    button.type='button';for(const [v,t] of Object.entries(labels)){const o=n('option',t);o.value=v;select.append(o);}
    let current=latest.get(p.codigo)?.intencao||'nao_informado',retry=null,busy=false;select.value=current;button.disabled=true;
    select.onchange=()=>{button.disabled=busy||select.value===current;};
    saved.setAttribute('role','status');button.onclick=async()=>{
     if(busy||select.value===current)return;
     const value=select.value;if(!retry||retry.value!==value)retry={value,id:crypto.randomUUID()};
     busy=true;button.disabled=true;select.disabled=true;saved.textContent='Salvando…';
     try{
      let rows;const payload={evento_id:retry.id,portal_codigo:p.codigo,intencao:value};
      try{rows=await request('POST','/rest/v1/talent_portal_intencoes',payload,{Prefer:'return=representation'});}
      catch(e){rows=await request('GET','/rest/v1/talent_portal_intencoes?select=evento_id,portal_codigo,intencao&evento_id=eq.'+retry.id);if(!rows?.length)throw e;}
      if(!rows?.some(r=>r.evento_id===retry.id&&r.portal_codigo===p.codigo&&r.intencao===value))throw Error();
      current=value;retry=null;saved.textContent='Preferência registrada. Nenhuma credencial enviada.';renderVault();
     }catch(e){saved.textContent='Não foi possível confirmar a gravação.';}finally{busy=false;select.disabled=false;button.disabled=select.value===current;}
    };
    label.append(select);const row=n('div',null,'ta-portal-row');row.append(label,button);item.append(row,saved);
    const vstatus=n('p','','faint small'),vbutton=n('button','','btn peq'),vmsg=n('p','','small faint');
    vstatus.setAttribute('role','status');vmsg.setAttribute('role','status');vbutton.type='button';
    let vaultAction=pending.get(p.codigo)||null,vbusy=false,vretry=null;
    function renderVault(){
     const active=vaultAction==='solicitar_conexao'||vaultAction==='solicitar_cadastro';
     if(!Array.isArray(requests)){vstatus.textContent='Solicitações indisponíveis. Reabra o Perfil.';vbutton.hidden=true;return;}
     vstatus.textContent=active?(vaultAction==='solicitar_conexao'?'Conexão solicitada':'Cadastro solicitado')+' · aguardando integração segura.':vaultAction==='cancelar_solicitacao'?'Solicitação cancelada.':'Nenhuma solicitação de conexão.';
     vbutton.hidden=!active&&!['tenho_conta','preciso_criar'].includes(current);
     vbutton.textContent=active?'Cancelar solicitação':current==='tenho_conta'?'Solicitar conexão':'Solicitar cadastro';
     vbutton.disabled=vbusy||(!active&&!unlocked);if(!active&&!unlocked&&['tenho_conta','preciso_criar'].includes(current))vstatus.textContent+=' Confirme o segundo fator acima.';
    }
    vbutton.onclick=async()=>{
     if(vbusy||!card.isConnected)return;
     const active=vaultAction==='solicitar_conexao'||vaultAction==='solicitar_cadastro';
     const acao=active?'cancelar_solicitacao':current==='tenho_conta'?'solicitar_conexao':current==='preciso_criar'?'solicitar_cadastro':null;
     if(!acao||(!active&&!unlocked))return;
     if(!active&&!confirm('Registrar solicitação para '+p.nome+'? Nenhuma senha será coletada, nenhuma conta criada e nenhuma candidatura autorizada agora.'))return;
     if(!vretry||vretry.acao!==acao)vretry={acao,id:crypto.randomUUID()};
     vbusy=true;renderVault();vmsg.textContent='Registrando…';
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
     finally{vbusy=false;renderVault();}
    };
    item.append(vstatus,vbutton,vmsg);renderers.push(renderVault);renderVault();list.append(item);
   }
   if(!portals.length)list.append(n('p','Nenhum portal disponível.','faint'));
  }catch(e){if(card.isConnected){billing.textContent='Não foi possível consultar os dados da conta.';list.append(n('p','Reabra o Perfil para tentar novamente.','faint'));}}
 }
 return {mount};
})();