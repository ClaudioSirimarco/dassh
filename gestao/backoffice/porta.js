// Entrada do Back-office. Google, GitHub e e-mail usam a mesma conta do Talent; quem pode entrar é decidido depois, no banco.
function irParaEntrada(){
 const lembra=k=>{try{return localStorage.getItem(k)}catch(_){return null}},ultimo=lembra('dassh-talent:metodo'),tela=n('div',null,'ent');
 session=null;shell=null;root.className='';root.removeAttribute('aria-busy');
 const arte=n('section',null,'ent-a'),m=n('span',null,'marca-bo'),img=n('img'),t=n('div'),h=n('h1','Da ideia à '),bar=n('div',null,'ent-b');
 img.src='/gestao/backoffice/marca.svg';img.alt='';m.append(img,n('span','DASSH Back-office'));h.append(n('em','venda.'));t.append(h,n('p','Todos os projetos DASSH em um só lugar.'));
 bar.setAttribute('aria-hidden','true');for(let i=0;i<5;i++)bar.append(n('i'));arte.append(m,t,bar);
 const lado=n('section',null,'ent-f'),c=n('div',null,'ent-c'),msg=n('p',null,'msg');msg.setAttribute('role','alert');
 const bt=(rot,id,cb,cls)=>{const b=button(null,cb,'ent-bt '+(cls||''));b.append(n('span',rot));if(ultimo===id)b.append(n('small','Último usado'));return b};
 c.append(n('h2','Entrar'),n('p','Área restrita à equipe DASSH.','faint'),bt('Continuar com Google','google',()=>provedor('google',msg),'primary'),bt('Continuar com GitHub','github',()=>provedor('github',msg)));
 const f=n('form',null,'ent-e'),abre=bt('Entrar com e-mail e senha','email',()=>{f.hidden=!f.hidden;abre.setAttribute('aria-expanded',String(!f.hidden));if(!f.hidden)mail.focus()}),campo=(rot,tipo,ac)=>{const l=n('label',rot),i=n('input');i.type=tipo;i.autocomplete=ac;i.required=true;l.append(i);f.append(l);return i};
 abre.setAttribute('aria-expanded','false');f.hidden=true;f.noValidate=true;const mail=campo('E-mail','email','username'),senha=campo('Senha','password','current-password'),vai=button('Entrar',null,'primary');vai.type='submit';f.append(vai);
 f.onsubmit=async ev=>{ev.preventDefault();if(!mail.value.trim()||!senha.value){msg.textContent='Preencha o e-mail e a senha.';return}
  vai.disabled=true;msg.textContent='';
  try{const x=await api('POST','/auth/v1/token?grant_type=password',{email:mail.value.trim(),password:senha.value}),s=sessaoDe(x);senha.value='';
   try{localStorage.setItem('dassh-talent:metodo','email');localStorage.setItem('dassh-talent:ultimo',new Date().toISOString());const e=await U().estado();if(e?.userId===s.user_id&&e.modo!=='aparelho')await U().regravar(s.user_id,s.refresh_token);else await U().guardar({userId:s.user_id,refreshToken:s.refresh_token,email:s.email,metodo:'email'})}catch(_){}
   return adotar(s);
  }catch(e){msg.textContent=e.status===400?'E-mail ou senha não conferem.':motivo(e)+'.';vai.disabled=false}};
 c.append(abre,f,msg);const r=n('p',null,'porta-rodape');for(const [t2,u] of [['Termos','/gestao/termos/'],['Privacidade','/gestao/privacidade/']]){const l=n('a',t2);l.href=u;r.append(l,' ')}c.append(r);lado.append(c);
 tela.append(arte,lado);root.replaceChildren(tela);veuLigar(false);document.title='Entrar · DASSH Back-office';
 U().estado().then(e=>{if(e&&e.modo!=='aparelho'&&tela.isConnected)c.insertBefore(bt('Entrar com '+U().nomeBiometria(),'x',irParaApp),abre)}).catch(()=>{});
}
// O app do Talent termina o login do provedor e devolve a sessão para cá (mesmo caminho de "?volta=backoffice").
async function provedor(prov,msg){
 try{
  const b=x=>btoa(String.fromCharCode(...new Uint8Array(x))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,''),v=b(crypto.getRandomValues(new Uint8Array(48))),d=b(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(v)));
  sessionStorage.setItem('dassh-talent:pkce',JSON.stringify({v,prov,manter:true,biometria:false}));sessionStorage.setItem('dassh-talent:volta',JSON.stringify({rota:rotaAtual(),em:Date.now()}));
  veuLigar(true,'Abrindo '+(prov==='google'?'o Google':'o GitHub')+'…');
  location.href=NUVEM+'/auth/v1/authorize?'+new URLSearchParams({provider:prov,redirect_to:APP_URL,code_challenge:d,code_challenge_method:'s256'});
 }catch(_){veuLigar(false);msg.textContent='Este navegador bloqueou a entrada. Libere os dados do site e tente de novo.'}
}
addEventListener('pageshow',e=>{if(e.persisted)veuLigar(false)});
