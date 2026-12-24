/* Segundo fator nativo Supabase Auth. Nenhum segredo é persistido pelo app.
   Usado também pelo Back-office (/backoffice/), que passa os próprios textos em `t` (opcional). */
window.TalentMfa=(()=>{
 const n=(t,v,c)=>{const e=document.createElement(t);if(v!=null)e.textContent=v;if(c)e.className=c;return e};
 const b=(t,cb)=>{const e=n('button',t,'btn peq');e.type='button';e.onclick=cb;return e};
 const factorId=v=>typeof v==='string'&&/^[0-9a-f-]{36}$/i.test(v);
 function mount(host,session,api,initial,onState,t={}){
  host.replaceChildren();
  const title=n('strong',t.titulo||'Confirme sua identidade'),status=n('p','','faint small'),body=n('div',null,'ta-mfa-body'),msg=n('p','','faint small');msg.setAttribute('role','status');host.append(title,status,body,msg);
  const request=(m,u,v)=>api(m,u,v,session.access_token);
  let busy=false,verified=initial===true;
  const live=()=>host.isConnected;
  function showStatus(){status.textContent=verified?'Segundo fator confirmado nesta sessão.':(t.status||'Para abrir o cofre, use seu aplicativo autenticador.');}
  function clear(){body.replaceChildren();msg.textContent='';}
  function begin(){if(busy||!live())return;busy=true;for(const e of body.querySelectorAll('button,input,select'))e.disabled=true;}
  function end(){busy=false;for(const e of body.querySelectorAll('button,input,select'))e.disabled=false;}
  async function load(){
   if(busy||!live())return;clear();begin();msg.textContent='Consultando fatores…';
   try{
    const user=await request('GET','/auth/v1/user');if(!live())return;
    if(user?.id!==session.user_id)throw Error();
    const factors=(Array.isArray(user.factors)?user.factors:[]).filter(f=>f.factor_type==='totp'&&factorId(f.id));
    const active=factors.filter(f=>f.status==='verified'),pending=factors.filter(f=>f.status==='unverified');
    clear();
    if(active.length){
     const select=n('select',null,'campo');for(const [i,f] of active.entries()){const o=n('option',f.friendly_name||'Autenticador '+(i+1));o.value=f.id;select.append(o);}
     select.setAttribute('aria-label','Autenticador');if(active.length>1)body.append(select);
     codeForm(()=>select.value);
    }else{
     body.append(n('p','Configure um aplicativo autenticador, como Microsoft Authenticator, Google Authenticator ou Apple Senhas. A configuração pertence à sua conta DASSH. Guarde o acesso ao autenticador.','faint small'));
     for(const f of pending){
      const row=n('div',null,'ta-mfa-pending');row.append(n('span','Configuração incompleta: '+(f.friendly_name||'Autenticador'),'faint small'),b('Remover configuração incompleta',async()=>{
       if(busy||!confirm('Remover somente esta configuração incompleta de autenticador?'))return;begin();
       try{await request('DELETE','/auth/v1/factors/'+encodeURIComponent(f.id));end();await load();}
       catch(_){msg.textContent='Não foi possível remover a configuração.';end();}
      }));body.append(row);
     }
     body.append(b('Configurar autenticador',async()=>{
      if(busy||!confirm('Configurar um novo fator TOTP na sua conta DASSH? Você precisará guardar acesso ao aplicativo autenticador.'))return;begin();msg.textContent='Preparando configuração…';
      try{
       const factor=await request('POST','/auth/v1/factors',{factor_type:'totp',issuer:'DASSH',friendly_name:'DASSH Talent'});
       if(!live())return;
       if(!factorId(factor?.id)||typeof factor?.totp?.secret!=='string'||!/^[A-Z2-7]+=*$/i.test(factor.totp.secret))throw Error();
       clear();body.append(n('p','No autenticador, adicione uma conta por chave de configuração. Use o nome DASSH Talent e a chave abaixo. Não compartilhe a chave.','faint small'));
       const qr=factor.totp.qr_code;
       if(typeof qr==='string'&&qr.startsWith('<svg')){
        const image=n('img');image.alt='QR para o aplicativo autenticador';image.width=180;image.height=180;
        image.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(qr);body.append(image);
       }
       const label=n('label','Chave de configuração'),secret=n('input',null,'campo');secret.type='password';secret.readOnly=true;secret.autocomplete='off';secret.spellcheck=false;secret.value=factor.totp.secret;label.append(secret);body.append(label,b('Copiar chave',async e=>{const q=e.currentTarget;try{await navigator.clipboard.writeText(secret.value);q.textContent='Chave copiada';}catch(_){secret.type='text';secret.select();msg.textContent='Não consegui copiar sozinho: a chave está à mostra, copie por ela.';}}),b('Mostrar ou ocultar chave',()=>{secret.type=secret.type==='text'?'password':'text';}));
       const pendingId=factor.id;codeForm(()=>pendingId);body.append(b('Ocultar configuração',()=>{if(busy)return;clear();load();}));
      }catch(_){if(live())msg.textContent='Não foi possível iniciar o cadastro do autenticador. Confira a configuração de MFA do serviço.';}finally{end();}
     }));
    }
   }catch(_){if(live()){msg.textContent='Não foi possível consultar os autenticadores. Entre novamente se necessário.';body.append(b('Tentar novamente',load));}}finally{end();}
  }
  function codeForm(getFactor){
   const label=n('label','Código de 6 dígitos'),code=n('input',null,'campo');code.type='text';code.inputMode='numeric';code.maxLength=6;code.autocomplete='one-time-code';code.spellcheck=false;label.append(code);
   code.classList.add('tp-otp');const verify=b(t.botao||'Abrir cofre',async()=>{
    if(busy||!live())return;
    const val=code.value.trim(),id=getFactor();if(!/^\d{6}$/.test(val)||!factorId(id)){msg.textContent='Informe o código de seis dígitos.';return;}
    begin();msg.textContent='Verificando no servidor…';code.value='';
    try{
     if(typeof session.verificarTotp!=='function'||!await session.verificarTotp(id,val))throw Error();
     if(!live())return;
     verified=await request('POST','/rest/v1/rpc/talent_vault_mfa_verificada',{})===true;
     if(!verified)throw Error();onState(true);clear();showStatus();msg.textContent='Autenticação adicional confirmada.';
    }catch(_){if(live()){msg.textContent='Não foi possível confirmar. Confira o código atual ou entre novamente.';}}
    finally{end();}
   });
   verify.className='btn lime grande';
   code.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();verify.click();}};
   body.append(label,verify);
  }
  showStatus();if(!verified)load();
 }
 return {mount};
})();