/* DASSH Talent — números de todas as telas, de uma fonte só.
   Fonte: talent_vagas (lista, uma linha por vaga) e talent_vagas_resumo (totais prontos do banco).
   Classes do banco: enviada | descartada | em_aberto. Nada aqui conta outra tabela. Funções puras (testadas em Node).
   Em aberto, cada vaga tem uma situação com dono (talent_vagas.situacao, calculada no banco): robo | voce | conferir | decidir. */
(function (raiz, fabrica) {
  const api = fabrica();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else raiz.TalentNumeros = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const CHAVES = ['total', 'enviada', 'descartada', 'em_aberto', 'hoje'];
  const classe = v => (['enviada', 'descartada', 'em_aberto'].includes(v && v.classe) ? v.classe : 'em_aberto');
  // Em aberto, por dono. A mesma regra está no banco (public.talent_situacao); aqui só nomes e explicação.
  const SITUACOES = Object.freeze([
    { id: 'robo', titulo: 'Com o robô', conta: 'aberto_robo', dica: 'Formulário começado na Gupy, para o robô terminar. Se faltar uma resposta sua, ela aparece em Fazer.' },
    { id: 'voce', titulo: 'Depende de você', conta: 'aberto_voce', dica: 'Falta um dado ou uma confirmação sua: requisito, experiência, salário ou login.' },
    { id: 'conferir', titulo: 'Conferir no portal', conta: 'aberto_conferir', dica: 'Pode ter sido enviada sem recibo. Conferir no portal antes de refazer.' },
    { id: 'decidir', titulo: 'Decidir', conta: 'aberto_decidir', dica: 'Achada e parada. Vai para a fila do robô ou é descartada com motivo.' }
  ]);
  const situacao = v => {
    const c = classe(v);
    if (c !== 'em_aberto') return c;
    return SITUACOES.some(s => s.id === (v && v.situacao)) ? v.situacao : 'decidir';
  };
  const tituloSituacao = v => (SITUACOES.find(s => s.id === situacao(v)) || {}).titulo || '';
  const enviadaNoDia = (v, hoje, dia) => classe(v) === 'enviada' && !!v.data_inscricao && dia(v.data_inscricao) === hoje;

  // Filtros iguais no app e no portal; `conta` diz qual número do resumo mostrar ao lado do nome.
  const FILTROS = Object.freeze([
    { id: 'todas', titulo: 'Todas', conta: 'total', teste: () => true },
    { id: 'enviadas', titulo: 'Enviadas', conta: 'enviada', teste: v => classe(v) === 'enviada' },
    { id: 'hoje', titulo: 'Hoje', conta: 'hoje', teste: (v, hoje, dia) => enviadaNoDia(v, hoje, dia) },
    { id: 'em_aberto', titulo: 'Em aberto', conta: 'em_aberto', teste: v => classe(v) === 'em_aberto' },
    ...SITUACOES.map(s => ({ id: s.id, titulo: s.titulo, conta: s.conta, dica: s.dica, teste: v => situacao(v) === s.id })),
    { id: 'descartadas', titulo: 'Descartadas', conta: 'descartada', teste: v => classe(v) === 'descartada' }
  ]);

  // Conta a lista de talent_vagas (mesma regra do banco).
  function contar(vagas, hoje, dia) {
    const n = { total: 0, enviada: 0, descartada: 0, em_aberto: 0, hoje: 0 };
    for (const s of SITUACOES) n[s.conta] = 0;
    for (const v of vagas || []) {
      n.total++;
      n[classe(v)]++;
      if (classe(v) === 'em_aberto') n['aberto_' + situacao(v)]++;
      if (enviadaNoDia(v, hoje, dia)) n.hoje++;
    }
    return n;
  }
  const confere = (a, b) => !!a && !!b && CHAVES.every(k => Number(a[k]) === Number(b[k]));
  const plural = (n, um, varios) => n + ' ' + (n === 1 ? um : varios);
  function linha(n) {
    if (!n) return 'Entre com sua conta para ver suas vagas.';
    return [plural(n.total, 'vaga', 'vagas'), plural(n.enviada, 'inscrição', 'inscrições'), n.hoje + ' hoje'].join(' · ');
  }
  // Inscrições por dia (só dias com inscrição), mais recentes por último.
  function porDia(enviadas, dia, maxDias) {
    const m = new Map();
    for (const v of enviadas || []) { const d = v.data_inscricao ? dia(v.data_inscricao) : ''; if (d) m.set(d, (m.get(d) || 0) + 1); }
    return [...m.entries()].sort((a, b) => a[0].localeCompare(b[0])).slice(-(maxDias || 14)).map(([d, n]) => ({ d, n }));
  }
  function porPortal(enviadas) {
    const m = new Map();
    for (const v of enviadas || []) { const p = String(v.plataforma || v.portal || 'Sem portal').trim() || 'Sem portal'; m.set(p, (m.get(p) || 0) + 1); }
    return [...m.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  }
  return Object.freeze({ CHAVES, FILTROS, SITUACOES, classe, situacao, tituloSituacao, contar, confere, linha, porDia, porPortal });
});
