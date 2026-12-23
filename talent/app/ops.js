/* DASSH Talent — como ler a situação de uma vaga.
   Recebe linhas de talent_vagas (fonte única). A busca de vagas roda por trás e não aparece no app. */
window.TalentOps = (function createTalentOps(){
  'use strict';
  const confirmed=new Set(['envio_confirmado','enviada_confirmada','enviada_e_encerrada']);
  const discarded=new Set(['descartada','anuncio_encerrado','expirada_sem_envio','encerrada_sem_envio_comprovado','encerrada_sem_envio_confirmado','fora_do_recorte_geografico','mapeada_fora_rota_sem_envio','anuncio_indisponivel']);
  const norm=v=>String(v??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
  const words=v=>String(v??'').replace(/_/g,' ');
  const dt=v=>v&&!Number.isNaN(Date.parse(v))?new Date(v).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo'}):'—';
  const safe=u=>typeof u==='string'&&/^https:\/\//i.test(u)?u:'';
  // Fonte única: numa vaga de talent_vagas, a classe calculada pelo banco decide; o status só serve sem classe.
  const isSent=r=>r?.classe?r.classe==='enviada':confirmed.has(r?.status);
  const isDiscarded=r=>r?.classe?r.classe==='descartada':discarded.has(r?.status);
  const isUnconfirmed=r=>r?.classe?r.classe==='em_aberto':!isSent(r)&&!isDiscarded(r);
  const statuses={
    enviada_e_encerrada:'Enviada e encerrada', sem_acao_no_portal:'Sem ação no portal',
    triagem_requisito_nao_confirmado:'Requisito a confirmar', requisito_nao_confirmado:'Requisito a confirmar',
    mapeada_sem_envio:'Mapeada sem envio', triada_sem_envio:'Triada sem envio',
    etapa_verificada:'Etapa verificada', tentativa_sem_recibo:'Tentativa sem recibo',
    aguarda_confirmacao_experiencia:'Experiência a confirmar', acao_do_candidato:'Ação sua',
    formulario_pendente:'Formulário pendente', etapa_pessoal_pendente:'Etapa pessoal pendente',
    anuncio_encerrado:'Anúncio encerrado', anuncio_indisponivel:'Anúncio indisponível',
    triagem_pendente_validacao_portal:'Validação pendente no portal',
    aguarda_validacao_historico:'Histórico a conferir', em_andamento:'Em andamento',
    fora_do_recorte_geografico:'Fora da região', contato_recrutador:'Contato do recrutador'
  };
  function statusLabel(r){
    if(r.status==='enviada_e_encerrada')return statuses[r.status];
    const state=r.dados?.acompanhamento_atual?.estado;
    if(isSent(r))return state==='aguardando_rh'?'Aguardando RH':'Envio confirmado';
    if(state==='processo_existente_sem_novo_envio')return 'Processo existente sem novo envio';
    const text=words(r.status);
    return statuses[r.status]||text.charAt(0).toUpperCase()+text.slice(1)||'Situação não informada';
  }
  function reason(r){
    if(!r||isSent(r)||/^(etapa_|acao_do_candidato|em_andamento|contato_recrutador|tentativa_sem_recibo|envio_relato_sem_recibo|curriculo_recebido|iniciada_sem_envio)/.test(r.status||''))return '';
    if(r.dados?.repescagem?.motivo)return String(r.dados.repescagem.motivo);
    if(/encerrad|expirad|indisponivel/.test(r.status))return 'Reavaliar apenas se houver anúncio ativo/republicação';
    if(/geografico|fora_rota/.test(r.status))return 'Reavaliar se localização ou modalidade mudar';
    if(/requisito|experiencia/.test(r.status))return 'Reavaliar após confirmação de requisito';
    if(/aguarda|pendente/.test(r.status))return 'Reavaliar após confirmação da pendência';
    if(/bloque|login/.test(r.status))return 'Reavaliar quando o acesso ou impedimento for resolvido';
    if(r.status==='descartada')return 'Revisar motivo original; não reenviar automaticamente';
    return '';
  }
  return {reason,isDiscarded,isSent,isUnconfirmed,statusLabel};
})();
