/* Talent — anexos privados em Storage, separados dos currículos ativos usados pelos agentes. */
window.TalentCV=(()=>{
const base='https://hxrdhetvrejiyrfdcfjo.supabase.co/storage/v1';
const key='sb_publishable_v8iFSJ-BblooLQidj2XXyw_iQ63m5GR';
const bucket='talent-curriculos', n=(tag,text,cls)=>{const e=document.createElement(tag);if(text!=null)e.textContent=text;if(cls)e.className=cls;return e};
const MAX=10*1024*1024;
function safeName(name){return String(name||'curriculo.pdf').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-zA-Z0-9_.-]/g,'_').replace(/^\.+/,'').slice(0,140).replace(/\.pdf$/i,'')+'.pdf'}
function validPDF(bytes){return bytes.length>=5&&String.fromCharCode(...bytes.slice(0,5))==='%PDF-'}
function mount(parent,session){
 if(!session?.user_id||!/^[0-9a-f-]{36}$/i.test(session.user_id))return;
 const box=n('div',null,'tc-files'),title=n('h3','Anexos de currículo'),note=n('p','PDF até 10 MB. Escolha no aparelho ou em serviços disponíveis no app Arquivos. Anexar não substitui automaticamente o currículo em uso.','faint small');
 const pick=n('input');pick.type='file';pick.accept='.pdf,application/pdf';pick.hidden=true;
 const add=n('button','＋ Anexar PDF','btn lime');add.type='button';add.onclick=()=>pick.click();
 const msg=n('p','','faint small');msg.setAttribute('role','status');const list=n('div',null,'tc-list');box.append(title,note,pick,add,msg,list);parent.append(box);
 const prefix=session.user_id;
 async function req(method,path,body,headers={}){
  if(Date.now()>=session.expira)throw Error('Sessão expirada. Entre novamente.');
  window.TalentAtualiza?.gravando(1); // enquanto envia ou apaga, o app não troca de versão
  const r=await fetch(base+path,{method,body,headers:{apikey:key,Authorization:'Bearer '+session.access_token,...headers},cache:'no-store',credentials:'omit'}).finally(()=>window.TalentAtualiza?.gravando(-1));
  if(!r.ok)throw Error('Não foi possível concluir a operação ('+r.status+').');
  return r;
 }
 const objectPath=name=>'/object/'+bucket+'/'+encodeURIComponent(prefix)+'/'+encodeURIComponent(name);
 let busy=false;
 async function load(){
  try{const r=await req('POST','/object/list/'+bucket,JSON.stringify({prefix,limit:100,offset:0,sortBy:{column:'created_at',order:'desc'}}),{'Content-Type':'application/json'});const items=await r.json();if(!Array.isArray(items))throw Error('Resposta inválida');if(!box.isConnected)return;list.replaceChildren();
   if(!items.length)list.append(n('p','Nenhum PDF anexado ainda.','faint small'));
   for(const f of items.filter(x=>x.id&&typeof x.name==='string'&&/^[a-zA-Z0-9_.-]+\.pdf$/i.test(x.name))){
    const row=n('div',null,'tc-row'),name=n('div',f.name.replace(/^[0-9a-f-]{36}--/i,''),'tc-name'),buttons=n('div',null,'tc-actions');
    const down=n('button','Baixar','btn peq');down.type='button';down.onclick=async()=>{try{const r=await req('GET','/object/authenticated/'+bucket+'/'+encodeURIComponent(prefix)+'/'+encodeURIComponent(f.name));const blob=await r.blob();const url=URL.createObjectURL(new Blob([blob],{type:'application/pdf'}));const a=n('a');a.href=url;a.download=f.name.replace(/^[0-9a-f-]{36}--/i,'');document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);}catch(e){msg.textContent=e.message;}};
    const del=n('button','Remover','btn peq');del.type='button';del.onclick=async()=>{if(busy||!confirm('Remover somente este PDF anexado? O currículo em uso no Drive não será alterado.'))return;busy=true;try{await req('DELETE',objectPath(f.name));msg.textContent='Anexo removido.';await load();}catch(e){msg.textContent=e.message;}finally{busy=false;}};
    buttons.append(down,del);row.append(name,buttons);list.append(row);
   }
  }catch(e){if(box.isConnected)msg.textContent='Não foi possível carregar os anexos. '+e.message;}
 }
 pick.onchange=async()=>{const file=pick.files?.[0];pick.value='';if(!file||busy)return;if(file.size>MAX||!file.size||!/\.pdf$/i.test(file.name)){msg.textContent='Escolha um PDF de até 10 MB.';return;}
  busy=true;add.disabled=true;msg.textContent='Enviando PDF…';
  try{if(!validPDF(new Uint8Array(await file.slice(0,5).arrayBuffer())))throw Error('O arquivo não parece ser um PDF válido.');
    const name=crypto.randomUUID()+'--'+safeName(file.name);
    await req('POST',objectPath(name),file,{'Content-Type':'application/pdf','x-upsert':'false'});
    msg.textContent='PDF anexado na sua área privada. Não alterou o currículo ativo.';await load();
  }catch(e){msg.textContent=e.message;}finally{busy=false;add.disabled=false;}
 };
 const providers=n('p','Google Drive, OneDrive e iCloud Drive: escolha pelo seletor de arquivos, quando disponível. Conexões diretas ainda não habilitadas.','faint small');box.append(providers);load();
}
return {mount,safeName,validPDF};
})();