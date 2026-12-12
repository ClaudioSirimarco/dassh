// Conciliação local em memória. O histórico aberto pela conta nunca sai do aparelho.
window.TalentReconcile=(()=>{
  'use strict';
  const clean=value=>String(value??'').trim().toLowerCase();
  const norm=value=>clean(value).normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,' ').trim();
  // Datas sem fuso publicadas pelo motor usam o horário de Brasília.
  function instant(value){
    const raw=String(value??'').trim();
    if(!/^\d{4}-\d\d-\d\d[T ]\d\d:\d\d/.test(raw))return NaN;
    return Date.parse(/[zZ]$|[+-]\d\d:?\d\d$/.test(raw)?raw:raw+'-03:00');
  }
  function keys(row){
    const result=new Map();
    function add(scope,value){
      const id=clean(value);
      if(!id||/^(0+|-|null|undefined|n\/a|não informado)$/.test(id))return;
      if(!result.has(scope))result.set(scope,new Set());
      result.get(scope).add(id);
    }
    const talent=clean(row.id_talent||row.id);
    if(/^c\d+$/.test(talent))add('talent',talent);
    const portal=norm(row.plataforma||row.portal);
    const company=norm(row.empresa);
    const channel=['gupy','linkedin','infojobs'].includes(portal)?portal:
      (portal&&company?portal+':'+company:'');
    if(channel){
      add(channel+':app',row.id_candidatura);
      add(channel+':job',row.id_vaga);
    }
    for(const href of [row.link,row.evidencia_url,row.link_evidencia]){
      if(!href)continue;
      let url;
      try{url=new URL(href);}catch{continue;}
      if(/(^|\.)gupy\.io$/.test(url.hostname)){
        add('gupy:app',url.pathname.match(/\/candidates\/applications\/(\d+)(?:\/|$)/)?.[1]);
        add('gupy:job',url.pathname.match(/\/jobs\/(\d+)(?:\/|$)/)?.[1]);
      }else if(/(^|\.)linkedin\.com$/.test(url.hostname)){
        add('linkedin:job',url.pathname.match(/\/jobs\/view\/(?:[^/]*-)?(\d+)(?:\/|$)/)?.[1]);
      }
    }
    return result;
  }
  // Recebe apenas linhas marcadas como enviadas pelas respectivas fontes.
  function count(history,diary,published){
    const cutoff=instant(published);
    const index=new Map(),groups=[],review=[],added=[];
    let repeated=0,base=0,linked=0;
    function visit(row,legacy){
      const ids=keys(row),matches=new Set();
      const hold=reason=>review.push({row,legacy,reason});
      for(const [scope,values] of ids){
        if(values.size!==1)return hold('IDs divergentes no registro');
        const group=index.get(scope+'|'+[...values][0]);
        if(group)matches.add(group);
      }
      if(matches.size>1)return hold('Mais de uma correspondência');
      let group=[...matches][0];
      if(group){
        for(const [scope,values] of ids){
          const prior=group.ids.get(scope);
          if(prior&&!prior.has([...values][0]))return hold('IDs conflitantes');
        }
        if(legacy)repeated++;
        else linked++;
      }else{
        if(!legacy&&history.length){
          if(!ids.size)return hold('Sem identificador comparável');
          const date=String(row.data_inscricao??'');
          // Para uma data sem horário, só considerar novo se até o início do dia
          // for posterior ao retrato. Nunca usar updated_at como data de envio.
          const when=instant(/^\d{4}-\d\d-\d\d$/.test(date)?date+'T00:00:00':date);
          if(!Number.isFinite(when)||!Number.isFinite(cutoff))return hold('Data insuficiente para comparar');
          if(when<=cutoff)return hold('Pode constar no histórico com outro ID');
        }
        group={ids:new Map()};
        groups.push(group);
        if(legacy)base++;
        else added.push(row);
      }
      for(const [scope,values] of ids){
        group.ids.set(scope,values);
        index.set(scope+'|'+[...values][0],group);
      }
    }
    history.forEach(row=>visit(row,true));
    // Começar pelos envios novos permite ligar a eles duplicatas sem data.
    const time=row=>instant(row.data_inscricao)||0;
    [...diary].sort((a,b)=>time(b)-time(a)).forEach(row=>visit(row,false));
    return {total:groups.length,base,added,linked,repeated,review};
  }
  return {count};
})();
