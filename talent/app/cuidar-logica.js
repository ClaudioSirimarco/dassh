/* DASSH Talent — regras de tela dos convites, sem DOM (testadas em Node). O banco confere tudo de novo. */
(function(raiz,fabrica){const api=fabrica();if(typeof module==='object'&&module.exports)module.exports=api;else raiz.TalentCuidarLogica=api;})(typeof self!=='undefined'?self:this,function(){
 'use strict';
 const FUSO='America/Sao_Paulo',DIA=86400000;
 /** Código do convite num endereço (#convite=… no app, #… na página do convite). '' = não há. */
 const codigoDe=h=>(/^#(?:convite=)?([0-9a-f]{64})$/.exec(String(h||''))||[])[1]||'';
 const linkDe=(codigo,aqui)=>new URL('../convite/#'+codigo,aqui).href;
 const limpo=t=>String(t||'').replace(/\s+/g,' ').trim();
 const primeiro=t=>limpo(t).split(' ')[0]||'esta pessoa';
 function iniciais(t){const p=limpo(t).split(' ').filter(x=>/\p{L}/u.test(x));if(!p.length)return '?';return (p.length>1?p[0][0]+p[p.length-1][0]:p[0].slice(0,2)).toUpperCase();}
 const diaDe=d=>new Intl.DateTimeFormat('en-CA',{timeZone:FUSO}).format(d);
 const hora=d=>new Intl.DateTimeFormat('pt-BR',{timeZone:FUSO,hour:'2-digit',minute:'2-digit'}).format(d);
 const dia=d=>new Intl.DateTimeFormat('pt-BR',{timeZone:FUSO,day:'numeric',month:'long'}).format(d);
 /** "hoje, 14:10", "ontem, 19:35" ou "12 de dezembro". */
 function quando(iso,agora=Date.now()){
  const d=new Date(iso||NaN);if(!Number.isFinite(d.getTime()))return '';
  const x=diaDe(d);if(x===diaDe(new Date(agora)))return 'hoje, '+hora(d);if(x===diaDe(new Date(agora-DIA)))return 'ontem, '+hora(d);return dia(d);
 }
 const data=iso=>{const d=new Date(iso||NaN);return Number.isFinite(d.getTime())?dia(d):'';};
 function prazo(iso,agora=Date.now()){
  const f=Date.parse(iso||'')-agora;if(!(f>0))return 'Venceu';const n=Math.ceil(f/DIA);return n<=1?'Vence em menos de 1 dia':'Vale por '+n+' dias';
 }
 const maiuscula=t=>t?t[0].toUpperCase()+t.slice(1):t;
 const plural=(n,um,muitos)=>n+' '+(n===1?um:muitos);
 /** O que falta no convite. '' = pode enviar. Mesmas regras do banco. */
 function falta(f,meu){
  if(!limpo(f.nome))return ['nome','Escreva o nome de quem você vai convidar.'];
  const e=limpo(f.email).toLowerCase();
  if(!/^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/.test(e)||e.length>254)return ['email','Confira o e-mail da pessoa.'];
  if(meu&&e===String(meu).trim().toLowerCase())return ['email','Este é o seu próprio e-mail.'];
  if(!f.acordo)return ['acordo','Marque que você quer compartilhar a sua busca.'];
  return '';
 }
 const RECUSAS={email_invalido:'Confira o e-mail da pessoa.',falta_nome:'Escreva o nome de quem você vai convidar.',e_voce:'Este é o seu próprio e-mail.',ja_cuida:'Esta pessoa já acompanha a sua busca.',limite_hora:'Muitos convites em pouco tempo. Tente de novo em uma hora.',falta_concordar:'Marque que você quer compartilhar a sua busca.',nivel_indisponivel:'Por enquanto, a pessoa só pode acompanhar.'};
 const recusa=e=>RECUSAS[e]||'Não foi possível criar o convite. Tente de novo.';
 /** Convite que não abre: [título, texto, o que o botão faz]. */
 const PORQUES={
  usado:['Este convite já foi usado','Se foi você, entre na sua conta para ver o perfil. Se não foi, peça um convite novo.','entrar'],
  vencido:['Este convite venceu','Cada convite vale por 7 dias. Peça um novo a quem mandou.','entrar'],
  invalido:['Este convite não vale mais','O link pode estar incompleto ou ter sido cancelado. Peça um novo a quem mandou.','entrar'],
  outro_email:['Este convite é de outro e-mail','Você entrou com outra conta.','trocar'],
  confirme_email:['Falta confirmar o seu e-mail','Abra a mensagem de confirmação que enviamos e tente de novo.','tentar'],
  sem_lugar:['Não há lugar livre neste perfil','O plano de quem convidou não comporta mais uma pessoa. Avise quem mandou o convite.','entrar'],
  perfis_demais:['Você já cuida de 3 perfis','Este é o limite por enquanto. Saia de um deles para aceitar este convite.','perfis']};
 const porque=e=>PORQUES[e]||PORQUES.invalido;
 const mensagem=(nome,link)=>'Oi, '+primeiro(nome)+'! Quero a sua ajuda para acompanhar a minha busca de vagas no DASSH Talent. Abra este link e entre com o e-mail que eu convidei:\n'+link;
 const FEITOS={convite_criado:'Convite criado',convite_cancelado:'Convite cancelado',convite_aceito:'Aceitou o convite',acesso_tirado:'Você tirou o acesso',convidado_saiu:'Saiu do seu perfil',sugestao_aceita:'Você aceitou a sugestão',sugestao_recusada:'Você recusou a sugestão'};
 const feito=r=>r&&(r.rotulo||FEITOS[r.acao])||'Usou o perfil';
 /** Frase da linha no Perfil. */
 function resumo(s){
  const p=s.pessoas||[],c=(s.convites||[]).filter(x=>!x.vencido),g=(s.sugestoes||[]).length;
  if(g)return plural(g,'sugestão espera','sugestões esperam')+' o seu OK';
  if(p.length)return p.length<3?p.map(x=>x.apelido).join(' e '):plural(p.length,'pessoa','pessoas');
  if(c.length)return plural(c.length,'convite enviado','convites enviados');
  return s.limite>0?'Convide alguém para acompanhar':'A partir do plano Plus';
 }
 /** Dá para usar? Resposta vazia ou estranha conta como "ainda não existe". */
 const serve=s=>!!s&&typeof s==='object'&&!Array.isArray(s)&&Number.isInteger(s.limite)&&Array.isArray(s.pessoas)&&Array.isArray(s.convites)&&Array.isArray(s.cuido);
 // Perguntas de Sim ou Não que podem ser sugeridas. A lista fechada de verdade é talent_priv.gestao_assunto_ok.
 const SIMNAO=[['cnh_b','Tem carteira de motorista B?'],['inicio_imediato','Pode começar já?'],['viagens','Aceita viajar a trabalho?'],['turnos','Aceita noite, turno ou fim de semana?'],['escala_6x1','Aceita escala 6x1?'],['escala_12x36','Aceita escala 12x36?'],['presencial_fora','Aceita presencial fora da região?'],['embarcado','Aceita trabalho embarcado?']];
 return Object.freeze({codigoDe,linkDe,limpo,primeiro,iniciais,quando,data,prazo,maiuscula,plural,falta,recusa,porque,mensagem,feito,resumo,serve,SIMNAO});
});
