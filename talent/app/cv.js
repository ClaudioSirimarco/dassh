/* Talent — currículos em PDF, cada pessoa na sua pasta privada. O robô anexa o mais novo (talent-envio, curriculo_ler). */
window.TalentCV=(()=>{
const base='https://hxrdhetvrejiyrfdcfjo.supabase.co/storage/v1';
const key='sb_publishable_v8iFSJ-BblooLQidj2XXyw_iQ63m5GR';
const bucket='talent-curriculos', n=(tag,text,cls)=>{const e=document.createElement(tag);if(text!=null)e.textContent=text;if(cls)e.className=cls;return e};
const MAX=5*1024*1024; // o robô não aceita maior
function safeName(name){return String(name||'curriculo.pdf').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-zA-Z0-9_.-]/g,'_').replace(/^\.+/,'').slice(0,140).replace(/\.pdf$/i,'')+'.pdf'}
function validPDF(bytes){return bytes.length>=5&&String.fromCharCode(...bytes.slice(0,5))==='%PDF-'}
async function chamar(session,method,path,body,headers={}){
 if(Date.now()>=session.expira)throw Error('Sessão expirada. Entre novamente.');
 window.TalentAtualiza?.gravando(1); // enquanto envia ou apaga, o app não troca de versão
 const r=await fetch(base+path,{method,body,headers:{apikey:key,Authorization:'Bearer '+session.access_token,...headers},cache:'no-store',credentials:'omit'}).finally(()=>window.TalentAtualiza?.gravando(-1));
 if(!r.ok)throw Error('Não foi possível concluir a operação ('+r.status+').');
 return r;
}
// Guarda o PDF e avisa a lista aberta no Perfil. Usado pelo botão de anexar e por quem monta o perfil com o currículo.
async function guardar(file,session){
 if(!file||!file.size||file.size>MAX||!/\.pdf$/i.test(file.name))throw Error('Escolha um PDF de até 5 MB.');
 if(!validPDF(new Uint8Array(await file.slice(0,5).arrayBuffer())))throw Error('O arquivo não parece ser um PDF válido.');
 const caminho='/object/'+bucket+'/'+encodeURIComponent(session.user_id)+'/'+encodeURIComponent(crypto.randomUUID()+'--'+safeName(file.name));
 await chamar(session,'POST',caminho,file,{'Content-Type':'application/pdf','x-upsert':'false'});
 window.dispatchEvent(new Event('talent-cv'));
}
function mount(parent,session){
 if(!session?.user_id||!/^[0-9a-f-]{36}$/i.test(session.user_id))return;
 const box=n('div',null,'tc-files'),title=n('h3','Currículo em PDF'),note=n('p','Fica guardado só na sua conta. Quando um site pedir o arquivo, o robô anexa o mais recente. PDF de até 5 MB.','faint small');
 const pick=n('input');pick.type='file';pick.accept='.pdf,application/pdf';pick.hidden=true;
 const add=n('button','＋ Anexar PDF','btn lime');add.type='button';add.onclick=()=>pick.click();
 const msg=n('p','','faint small');msg.setAttribute('role','status');const list=n('div',null,'tc-list');box.append(title,note,pick,add,msg,list);parent.append(box);
 const prefix=session.user_id;
 async function req(method,path,body,headers={}){
  return chamar(session,method,path,body,headers);
 }
 const objectPath=name=>'/object/'+bucket+'/'+encodeURIComponent(prefix)+'/'+encodeURIComponent(name);
 let busy=false;
 async function load(){
  try{const r=await req('POST','/object/list/'+bucket,JSON.stringify({prefix,limit:100,offset:0,sortBy:{column:'created_at',order:'desc'}}),{'Content-Type':'application/json'});const items=await r.json();if(!Array.isArray(items))throw Error('Resposta inválida');if(!box.isConnected)return;list.replaceChildren();
   if(!items.length)list.append(n('p','Nenhum PDF guardado ainda. Sem ele, o robô para nos sites que pedem o arquivo.','faint small'));
   let emUso=false;
   for(const f of items.filter(x=>x.id&&typeof x.name==='string'&&/^[a-zA-Z0-9_.-]+\.pdf$/i.test(x.name))){
    const row=n('div',null,'tc-row'),name=n('div',f.name.replace(/^[0-9a-f-]{36}--/i,''),'tc-name'),quando=new Date(f.created_at),usa=!emUso&&f.metadata?.size>0&&f.metadata.size<=MAX,buttons=n('div',null,'tc-actions');
    if(usa)emUso=true;
    name.append(n('small',[usa?'Em uso pelo robô':'',isNaN(quando)?'':'guardado em '+quando.toLocaleDateString('pt-BR')].filter(Boolean).join(' · '),'faint tc-info'));
    const down=n('button','Baixar','btn peq');down.type='button';down.onclick=async()=>{try{const r=await req('GET','/object/authenticated/'+bucket+'/'+encodeURIComponent(prefix)+'/'+encodeURIComponent(f.name));const blob=await r.blob();const url=URL.createObjectURL(new Blob([blob],{type:'application/pdf'}));const a=n('a');a.href=url;a.download=f.name.replace(/^[0-9a-f-]{36}--/i,'');document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);}catch(e){msg.textContent=e.message;}};
    const del=n('button','Remover','btn peq');del.type='button';del.onclick=async()=>{if(busy||!confirm('Remover este PDF da sua conta? O robô passa a usar o mais recente que sobrar.'))return;busy=true;try{await req('DELETE',objectPath(f.name));msg.textContent='PDF removido.';await load();}catch(e){msg.textContent=e.message;}finally{busy=false;}};
    buttons.append(down,del);row.append(name,buttons);list.append(row);
   }
  }catch(e){if(box.isConnected)msg.textContent='Não foi possível carregar os seus arquivos. '+e.message;}
 }
 pick.onchange=async()=>{const file=pick.files?.[0];pick.value='';if(!file||busy)return;
  busy=true;add.disabled=true;msg.textContent='Enviando PDF…';
  try{await guardar(file,session);msg.textContent='Currículo guardado. O robô já usa este.';
  }catch(e){msg.textContent=e.message;}finally{busy=false;add.disabled=false;}
 };
 const novo=()=>{if(box.isConnected)load();else window.removeEventListener('talent-cv',novo);};window.addEventListener('talent-cv',novo);load();
}
return {mount,guardar,safeName,validPDF};
})();