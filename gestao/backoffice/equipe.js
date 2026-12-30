// Equipe do Back-office: convite, níveis e projetos. Tudo é conferido no banco (dassh_equipe_*); aqui é só a tela.
let eqp=null,eqpErro=null;
const NIVEIS=[['administrador','Administrador','Vê tudo dos projetos dele, com clientes e financeiro, e cuida dos incidentes.'],['gestor','Gestor','Vê a operação e a infraestrutura e cuida dos incidentes. Não vê clientes nem dinheiro.'],['leitura','Só leitura','Olha a operação e a infraestrutura. Não muda nada.']];
const CONV='dassh-bo:convite',ACAO={convidou:'Convidou',aceitou:'Aceitou o convite',cancelar:'Convite cancelado',tirar:'Acesso retirado',ajustar:'Acesso alterado'};
const nomesProj=p=>p.includes('*')?'Todos os projetos':p.join(', ');
const rpcEq=(f,v)=>api('POST','/rest/v1/rpc/'+f,v||{},session.access_token);
async function equipeCarregar(s){
 if(s.papel!=='proprietario')return;
 try{eqp=await api('POST','/rest/v1/rpc/dassh_equipe_ver',{},s.access_token);eqpErro=null}catch(e){eqpErro=motivo(e)}
}
async function equipeAtualizar(){await equipeCarregar(session);render()}
const comCodigoOk=()=>{try{return JSON.parse(atob(session.access_token.split('.')[1].replace(/-/g,'+').replace(/_/g,'/'))).aal==='aal2'}catch(_){return false}};
function janela(titulo,texto){
 const d=n('dialog',null,'sair'),corpo=n('div');d.append(n('h2',titulo));if(texto)d.append(n('p',texto,'faint small'));d.append(corpo);
 d.addEventListener('close',()=>d.remove(),{once:true});document.body.append(d);d.showModal();return{d,corpo};
}
// Mexer na equipe pede o código do autenticador uma vez por sessão.
function comCodigo(fazer,porque){
 if(comCodigoOk())return fazer();
 const s=session,{d,corpo}=janela('Confirme que é você',porque||'Convidar ou mudar o acesso de alguém pede o código do autenticador.'),h=n('div',null,'porta-mfa');corpo.append(h);
 const a=n('div',null,'porta-acoes');a.append(button('Cancelar',()=>d.close()));d.append(a);
 renovar().then(()=>window.TalentMfa.mount(h,s,api,false,ok=>{if(ok&&session===s){d.close();fazer()}},{titulo:'Aplicativo autenticador',status:'Google Authenticator, Microsoft Authenticator ou Senhas da Apple.',botao:'Confirmar código'}));
}
function camposAcesso(f,nivel,projetos){
 const l=n('label','Nível','r'),s=n('select'),ex=n('small',null,'faint');for(const [v,t] of NIVEIS){const o=n('option',t);o.value=v;s.append(o)}s.value=nivel;l.append(s);
 const diz=()=>{ex.textContent=NIVEIS.find(x=>x[0]===s.value)[2]};s.onchange=diz;diz();
 const fs=n('fieldset'),cx=[];fs.append(n('legend','Projetos'));
 for(const [v,t] of [['*','Todos, inclusive os futuros'],...eqp.projetos.map(p=>[p,p])]){const c=n('label',null,'c'),i=n('input');i.type='checkbox';i.value=v;i.checked=projetos.includes(v);c.append(i,n('span',t));fs.append(c);cx.push(i)}
 const trava=()=>{for(const i of cx.slice(1)){i.disabled=cx[0].checked;if(cx[0].checked)i.checked=false}};cx[0].onchange=trava;trava();
 f.append(l,ex,fs);return()=>({nivel:s.value,projetos:cx.filter(i=>i.checked).map(i=>i.value)});
}
const campo=(rot,tipo,max)=>{const l=n('label',rot,'r'),i=n('input');i.type=tipo;i.maxLength=max;i.autocomplete='off';l.append(i);return[l,i]};
function convidar(){
 const {d,corpo}=janela('Convidar pessoa','O convite vale 3 dias, serve uma vez e só para este e-mail.'),f=n('form',null,'fm'),[ln,nome]=campo('Nome','text',60),[le,mail]=campo('E-mail','email',254);
 f.noValidate=true;f.append(ln,le);const ler=camposAcesso(f,'leitura',[]),msg=n('p',null,'msg'),a=n('div',null,'porta-acoes'),vai=button('Criar convite',null,'primary');msg.setAttribute('role','alert');vai.type='submit';f.onchange=()=>{msg.textContent=''};a.append(vai,button('Cancelar',()=>d.close()));f.append(msg,a);corpo.append(f);
 f.onsubmit=async ev=>{
  ev.preventDefault();const v=ler();if(!v.projetos.length){msg.textContent='Escolha pelo menos um projeto.';return}
  vai.disabled=true;msg.textContent='';
  try{
   const r=await rpcEq('dassh_equipe_convidar',{p_email:mail.value,p_nome:nome.value,p_nivel:v.nivel,p_projetos:v.projetos});
   if(r.estado!=='ok'){msg.textContent={email_invalido:'Confira o e-mail.',falta_nome:'Escreva o nome.',falta_projeto:'Escolha pelo menos um projeto.',ja_tem:'Esta pessoa já tem acesso.',limite_hora:'Muitos convites nesta hora. Tente mais tarde.'}[r.estado]||'Não foi possível criar.';vai.disabled=false;return}
   const url=location.origin+location.pathname+'#convite='+r.codigo;
   const c=button('Copiar link',async()=>{try{await navigator.clipboard.writeText(url);c.textContent='Link copiado'}catch(_){campoUrl.select()}},'primary'),campoUrl=n('input'),b=n('div',null,'porta-acoes');campoUrl.readOnly=true;campoUrl.value=url;campoUrl.setAttribute('aria-label','Link do convite');
   b.append(c);if(navigator.share)b.append(button('Compartilhar',()=>navigator.share({title:'Convite para o DASSH Back-office',url}).catch(()=>{})));b.append(button('Fechar',()=>d.close()));
   corpo.className='fm';corpo.replaceChildren(n('p','Convite pronto para '+nome.value.trim()+'. Mande este link só para essa pessoa: ele não aparece de novo.'),campoUrl,b);equipeAtualizar();
  }catch(e){msg.textContent=motivo(e)+'.';vai.disabled=false}
 };nome.focus();
}
function ajustar(p){
 const {d,corpo}=janela(p.nome,p.email),f=n('form',null,'fm'),ler=camposAcesso(f,p.nivel,p.projetos),msg=n('p',null,'msg'),a=n('div',null,'porta-acoes'),vai=button('Salvar',null,'primary');vai.type='submit';
 const mudar=async v=>{try{if(!await rpcEq('dassh_equipe_mudar',v))throw Error('Não foi salvo');d.close();equipeAtualizar()}catch(e){msg.textContent=motivo(e)+'.'}};
 let certeza=false;const t=button('Tirar acesso',()=>{if(!certeza){certeza=true;t.textContent='Confirmar: tirar agora';return}mudar({p_id:p.id,p_acao:'tirar'})});
 a.append(vai,t,button('Cancelar',()=>d.close()));f.append(msg,a);corpo.append(f);
 f.onsubmit=ev=>{ev.preventDefault();const v=ler();if(!v.projetos.length){msg.textContent='Escolha pelo menos um projeto.';return}mudar({p_id:p.id,p_acao:'ajustar',p_nivel:v.nivel,p_projetos:v.projetos})};
}
async function cancelarConvite(c){
 const antes=eqp;eqp={...eqp,convites:eqp.convites.filter(x=>x.id!==c.id)};render();
 try{if(!await rpcEq('dassh_equipe_mudar',{p_id:c.id,p_acao:'cancelar'}))throw Error('O convite já não estava aberto');equipeAtualizar()}catch(e){eqp=antes;erroBg='não foi possível cancelar. '+motivo(e);render()}
}
function vEquipe(c){
 if(!eqp){const b=bloco(c,'Equipe');b.append(n('p',eqpErro?eqpErro+'.':'Carregando…','vazio'));if(eqpErro)b.append(button('Tentar de novo',()=>load(true)));return}
 const b=bloco(c,'Quem tem acesso',button('Convidar pessoa',()=>comCodigo(convidar),'primary'));
 tabela(b,[['Pessoa','larga'],['Nível','curta'],['Projetos','larga sec'],['Código','curta sec'],['Último acesso','curta']],[{cel:[dupla('Você',session.email||''),'Proprietário','Todos os projetos',comCodigoOk()?'Confirmado':'Opcional','agora']},
  ...eqp.pessoas.map(p=>({abre:()=>comCodigo(()=>ajustar(p)),cel:[dupla(p.nome,p.email),PAPEL[p.nivel],nomesProj(p.projetos),p.segundo_fator?'Cadastrado':'Falta cadastrar',ha(p.ultimo_acesso)]}))]);
 tabela(bloco(c,'Convites esperando resposta'),[['Pessoa','larga'],['Nível','curta'],['Projetos','larga sec'],['Vence','curta sec'],['','curta']],eqp.convites.map(x=>({cel:[dupla(x.nome,x.email),PAPEL[x.nivel],nomesProj(x.projetos),x.vencido?'Venceu':dc(x.vence_em),button('Cancelar',()=>comCodigo(()=>cancelarConvite(x)))]})),'Nenhum convite aberto.');
 const g=bloco(c,'O que cada nível pode');pares(g,NIVEIS.map(([,t,d])=>[t,d]));g.classList.add('niveis');
 tabela(bloco(c,'Histórico de acesso','últimos 20'),[['O que houve','larga'],['Acesso','larga sec'],['Quando','curta']],eqp.registro.map(r=>({cel:[dupla(r.nome,ACAO[r.acao]||r.acao),r.detalhe?(([a,b])=>(PAPEL[a]||a)+': '+(b==='*'?'todos os projetos':b))(r.detalhe.split(': ')):'—',dc(r.em)]})),'Ninguém foi convidado ainda.');
}
// ---- quem recebe o convite. O código sai do endereço na hora e fica só nesta aba até ser usado.
function conviteGuardar(){
 const m=location.hash.match(/^#convite=([0-9a-f]{64})$/);if(!m)return false;
 try{sessionStorage.setItem(CONV,m[1])}catch(_){}history.replaceState(null,'',location.pathname);return true;
}
const conviteLer=()=>{try{return sessionStorage.getItem(CONV)}catch(_){return null}},conviteEsquecer=()=>{try{sessionStorage.removeItem(CONV)}catch(_){}};
const RECUSA={invalido:'Este convite não vale mais.',usado:'Este convite já foi usado.',vencido:'Este convite venceu.'};
async function conviteAbrir(){
 let r;try{r=await api('POST','/rest/v1/rpc/dassh_equipe_convite',{p_codigo:conviteLer()})}catch(e){return porta('Não foi possível abrir o convite',motivo(e)+'.',[['Tentar de novo',conviteAbrir,'primary']])}
 if(r.estado!=='ok'){conviteEsquecer();return porta(RECUSA[r.estado]||RECUSA.invalido,'Peça um convite novo a quem mandou.',[['Entrar no Back-office',irParaEntrada]])}
 porta('Convite para o Back-office','Nível: '+PAPEL[r.nivel]+'. Projetos: '+nomesProj(r.projetos)+'. Use a conta do e-mail '+r.email+', com Google, GitHub ou senha. Depois você cadastra um aplicativo autenticador.',[['Já tenho conta: entrar',iniciar,'primary'],['Criar conta com senha',()=>conviteConta(r.email)]]);
}
function conviteConta(dica){
 const c=cartaoPorta('Criar sua conta','Use o e-mail convidado: '+dica+'.'),f=n('form',null,'fm'),[le,mail]=campo('E-mail','email',254),[ls,senha]=campo('Senha (pelo menos 10 caracteres)','password',72),msg=n('p',null,'msg'),a=n('div',null,'porta-acoes'),vai=button('Criar conta',null,'primary');
 mail.autocomplete='email';senha.autocomplete='new-password';vai.type='submit';msg.setAttribute('role','alert');f.noValidate=true;a.append(vai,button('Voltar',conviteAbrir));f.append(le,ls,msg,a);c.append(f);
 f.onsubmit=async ev=>{ev.preventDefault();const e=mail.value.trim().toLowerCase();
  if(e[0]!==dica[0]||e.split('@')[1]!==dica.split('@')[1]){msg.textContent='Este convite é para '+dica+'.';return}
  if(senha.value.length<10){msg.textContent='A senha precisa de pelo menos 10 caracteres.';return}
  vai.disabled=true;msg.textContent='';
  try{const r=await api('POST','/auth/v1/signup?'+new URLSearchParams({redirect_to:APP_URL}),{email:e,password:senha.value});
   if(r?.access_token)return adotar(sessaoDe(r,e));
   porta('Confirme o seu e-mail','Enviamos uma mensagem para '+e+'. Toque no link dela e depois volte aqui ou abra o convite de novo para entrar.',[['Já confirmei: entrar',iniciar,'primary']]);
  }catch(x){msg.textContent=motivo(x)+'.';vai.disabled=false}};
 mail.focus();
}
// devolve true quando pode seguir para o Back-office
async function conviteAceitar(s){
 const r=await api('POST','/rest/v1/rpc/dassh_equipe_convite',{p_codigo:conviteLer(),p_aceitar:true},s.access_token);
 if(r.estado==='outro_email'){porta('Este convite é para outro e-mail','Ele foi feito para '+r.email+' e você entrou como '+(s.email||'outra conta')+'.',[['Entrar com outra conta',()=>sair(s,true),'primary'],['Desistir do convite',()=>{conviteEsquecer();adotar(s)}]]);return false}
 if(r.estado==='confirme_email'){porta('Confirme o seu e-mail','Toque no link que mandamos para '+(s.email||'o seu e-mail')+' e tente de novo.',[['Já confirmei',()=>adotar(s),'primary']]);return false}
 conviteEsquecer();return true;
}
