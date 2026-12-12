/* Geocodificação de bairros/cidades — Photon/OpenStreetMap (piloto de baixo volume). */
window.TalentGeo=(()=>{
function parse(features){
 const seen=new Set(),out=[];
 for(const f of (Array.isArray(features)?features:[])){
  const p=f?.properties||{},c=f?.geometry?.coordinates;
  if(p.countrycode!=='BR'||!p.name||!Array.isArray(c)||!Number.isFinite(c[0])||!Number.isFinite(c[1])||Math.abs(c[0])>180||Math.abs(c[1])>90||!p.osm_type||!p.osm_id)continue;
  const label=[...new Set([p.name,p.district,p.city,p.state,'Brasil'].filter(Boolean))].join(', ');
  const id=String(p.osm_type)+':'+String(p.osm_id);
  if(seen.has(id))continue;seen.add(id);out.push({label:label.slice(0,160),lat:c[1],lon:c[0],id});
 }
 return out.slice(0,6);
}
function attach(input,p){
 let selection=Number.isFinite(p?.origem_lat)&&Number.isFinite(p?.origem_lon)&&p?.origem_geo_id?{label:input.value,lat:p.origem_lat,lon:p.origem_lon,id:p.origem_geo_id}:null;
 let timer=null,controller=null,serial=0,lastAt=0;
 input.autocomplete='off';input.placeholder='Ex.: Barra da Tijuca, Rio de Janeiro';
 const box=document.createElement('div');box.className='tg-box';
 const note=document.createElement('p');note.className='faint small';note.textContent='Bairro ou cidade, sem endereço completo. Sugestões externas do mapa.';
 const status=document.createElement('div');status.className='faint small';status.setAttribute('role','status');
 const list=document.createElement('div');list.className='tg-list';list.setAttribute('aria-label','Sugestões de localização');
 const source=document.createElement('a');source.href='https://www.openstreetmap.org/copyright';source.target='_blank';source.rel='noopener noreferrer';source.className='faint small';source.textContent='Mapa: Photon · © OpenStreetMap';
 box.append(status,list,note,source);input.closest('label').after(box);
 const refresh=()=>{status.textContent=selection?'✓ Localização confirmada':'';};
 refresh();
 async function search(){
  const q=input.value.trim(),seq=++serial;
  if(controller)controller.abort();
  list.replaceChildren();
  if(q.length<3||q.length>100||/\d/.test(q)||/\b(rua|avenida|travessa|alameda|apto|apartamento|cep)\b/i.test(q))return;
  const wait=Math.max(0,1300-(Date.now()-lastAt));if(wait){timer=setTimeout(search,wait);return;}
  controller=new AbortController();lastAt=Date.now();status.textContent='Buscando localidades…';
  try{
   const url=new URL('https://photon.komoot.io/api/');
   url.searchParams.set('q',q);url.searchParams.set('countrycode','BR');url.searchParams.set('limit','6');
   for(const l of ['city','district','locality'])url.searchParams.append('layer',l);
   const r=await fetch(url,{signal:controller.signal,credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store'});if(!r.ok)throw Error();
   const data=parse((await r.json()).features);
   if(seq!==serial||input.value.trim()!==q||!input.isConnected)return;
   status.textContent=data.length?'Selecione a localização correta:':'Nenhuma localidade encontrada. Inclua a cidade ou UF.';
   for(const item of data){
    const b=document.createElement('button');b.type='button';b.className='tg-option';b.textContent=item.label;
    b.onclick=()=>{serial++;if(controller)controller.abort();selection=item;input.value=item.label;list.replaceChildren();refresh();};list.append(b);
   }
  }catch(e){if(seq===serial&&e.name!=='AbortError')status.textContent='Mapa indisponível no momento. Tente novamente ou mantenha o raio desativado.';}
 }
 function schedule(){clearTimeout(timer);timer=setTimeout(search,850);}
 input.addEventListener('input',()=>{selection=null;serial++;if(controller)controller.abort();clearTimeout(timer);list.replaceChildren();refresh();schedule();});
 input.addEventListener('focus',()=>{if(!selection&&input.value.trim().length>=3)schedule();});
 return {get:()=>selection&&input.value===selection.label?selection:null};
}
return {attach,parse};
})();