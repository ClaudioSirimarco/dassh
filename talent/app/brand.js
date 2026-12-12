/* DASSH Talent — identidade única. O símbolo e a tipografia vêm dos arquivos oficiais. */
window.TalentBrand = (() => {
  'use strict';
  const asset='../marca/simbolo.svg';
  const colors=()=>{const css=getComputedStyle(document.documentElement);const token=k=>{const v=css.getPropertyValue('--'+k).trim();if(!v)throw new Error('Token de marca ausente: '+k);return v;};return {ink:token('ink'),lime:token('lime'),bg:token('bg'),card:token('card'),raised:token('raised'),line:token('line'),secondary:token('t2'),muted:token('t3'),radius:parseFloat(token('r'))};};
  function logo(){
    const root=document.createElement('span');root.className='marca';root.setAttribute('aria-label','DASSH Talent');
    const img=document.createElement('img');img.src=asset;img.alt='';
    const name=document.createElement('span');name.textContent='DASSH';
    const sub=document.createElement('small');sub.textContent='TALENT';name.append(sub);root.append(img,name);return root;
  }
  async function ready(){
    if(!document.fonts)throw Error('Fonte oficial indisponível neste navegador.');
    for(const weight of [400,600,700]){
      const loaded=await document.fonts.load(weight+' 32px Jakarta','DASSH Talent');
      if(!loaded.length||!loaded.every(f=>f.status==='loaded'))throw Error('Não foi possível carregar a fonte oficial.');
    }
    const img=new Image();img.src=asset;
    if(img.decode)await img.decode();else await new Promise((ok,fail)=>{if(img.complete){img.naturalWidth?ok():fail(Error('Símbolo indisponível'));}else{img.onload=ok;img.onerror=fail;}});
    if(!img.naturalWidth)throw Error('Símbolo oficial indisponível.');
    return {img,colors:colors()};
  }
  const font=(weight,size)=>weight+' '+size+'px Jakarta';
  function spaced(ctx,value,x,y,spacing){for(const char of value){ctx.fillText(char,x,y);x+=ctx.measureText(char).width+spacing;}}
  function drawLogo(ctx,img,c,x,y,size){
    ctx.drawImage(img,x,y,size,size);
    const tx=x+size+Math.round(size*.27);
    ctx.fillStyle=c.ink;ctx.font=font(700,Math.round(size*.56));ctx.fillText('DASSH',tx,y+size*.54);
    ctx.fillStyle=c.muted;ctx.font=font(600,Math.round(size*.27));spaced(ctx,'TALENT',tx,y+size*.84,size*.086);
  }
  return Object.freeze({logo,ready,font,drawLogo,colors});
})();
