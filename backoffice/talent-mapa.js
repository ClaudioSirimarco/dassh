// Seção Talent do DASSH Back-office, aba "Mapa e história": infraestrutura, proposta e evolução desde o primeiro dia.
// Conteúdo estático (não lê o banco). Fontes: PortalVagas (Log_Agentes, plano-produto, ARQUITETURA),
// DASSH-talent (git e docs/historico), dassh (git), Supabase produção (cron, Edge Functions) e Cloudflare.
// Atualizado em 22/12/2026.
(() => {
  'use strict'
  const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e }
  const secao = (titulo, sub) => { const s = el('section', 'panel mapa'); s.append(el('h2', null, titulo)); if (sub) s.append(el('p', 'faint small', sub)); return s }

  // ---------------------------------------------------------------- 1. proposta
  const PROPOSTA = {
    tese: 'O valor está no motor (agentes que buscam, se candidatam e acompanham cada processo). O app é onde a pessoa vê e comanda o motor. Os dois são vendidos juntos, por assinatura.',
    regras: [
      ['Honestidade', 'nunca inventa certificação, idioma, experiência ou salário; dúvida vira pergunta para o titular'],
      ['Pretensão por vaga', 'calculada por cargo, nível, local, modalidade e mercado, nunca um valor fixo'],
      ['Acompanhamento', 'depois do envio, segue cada processo: avanços, testes, entrevistas e reprovações'],
      ['O titular decide o pessoal', 'documentos, PcD, parentes, salário e consentimentos só ele responde'],
      ['Uma fonte de verdade', 'tudo nasce no diário do banco; toda tela lê o mesmo número'],
      ['Nada no notebook', 'o motor roda na nuvem; o computador pode ficar desligado'],
    ],
  }

  // ---------------------------------------------------------------- 2. desenho da infraestrutura (SVG estático)
  const SVG = `
<svg viewBox="0 0 1240 700" role="img" aria-labelledby="mapa-t mapa-d" class="mapa-svg">
  <title id="mapa-t">Infraestrutura do DASSH Talent em 16/12/2026</title>
  <desc id="mapa-d">Fontes de vagas alimentam o radar; o banco Supabase de produção guarda tudo e roda a esteira; o executor no GitHub Actions se inscreve na Gupy; app, portal, widget e Back-office leem o mesmo resumo.</desc>
  <defs>
    <marker id="seta" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="#141414"/></marker>
  </defs>

  <!-- colunas -->
  <g class="col-t">
    <text x="95" y="28">FONTES</text><text x="330" y="28">COLETA</text><text x="640" y="28">BANCO · SUPABASE PRODUÇÃO (sa-east-1)</text><text x="1110" y="28">TELAS</text>
  </g>

  <!-- fontes -->
  <g class="cx fonte">
    <rect x="20" y="50" width="160" height="300" rx="16"/>
    <text x="100" y="82">Gupy</text><text x="100" y="114">LinkedIn</text><text x="100" y="146">InfoJobs</text><text x="100" y="178">Pandapé</text>
    <text x="100" y="210">Recrutei</text><text x="100" y="242">Lever / Greenhouse</text><text x="100" y="274">Workday</text><text x="100" y="306">e-mails da Gupy</text><text x="100" y="334" class="mini">anúncios públicos</text>
  </g>

  <!-- coleta -->
  <g class="cx nuvem">
    <rect x="230" y="50" width="200" height="130" rx="16"/>
    <text x="330" y="80" class="forte">Radar</text>
    <text x="330" y="104">Edge Function talent-radar</text>
    <text x="330" y="126">pg_cron · minutos 7 e 37</text>
    <text x="330" y="152" class="mini">só TI · respeita robots.txt</text>
  </g>
  <g class="cx reserva">
    <rect x="230" y="200" width="200" height="110" rx="16"/>
    <text x="330" y="228" class="forte">Radar de reserva</text>
    <text x="330" y="252">GitHub Actions</text>
    <text x="330" y="274">→ talent-radar-ingest (OIDC)</text>
  </g>

  <!-- banco -->
  <g class="cx banco">
    <rect x="480" y="50" width="520" height="560" rx="20"/>
  </g>
  <g class="cx tab">
    <rect x="505" y="70" width="220" height="60" rx="12"/><text x="615" y="96" class="forte">talent_cloud_radar</text><text x="615" y="116" class="mini">anúncios coletados</text>
    <rect x="755" y="70" width="220" height="60" rx="12"/><text x="865" y="96" class="forte">Analista</text><text x="865" y="116" class="mini">pg_cron a cada 15 min</text>
    <rect x="505" y="160" width="140" height="70" rx="12"/><text x="575" y="188" class="forte">Fila de envio</text><text x="575" y="208" class="mini">talent_fila_envio</text>
    <rect x="665" y="160" width="140" height="70" rx="12"/><text x="735" y="188" class="forte">Match</text><text x="735" y="208" class="mini">você escolhe</text>
    <rect x="825" y="160" width="150" height="70" rx="12"/><text x="900" y="188" class="forte">Perguntas</text><text x="900" y="208" class="mini">talent_perguntas</text>
    <rect x="505" y="270" width="470" height="70" rx="12" class="diario"/><text x="740" y="298" class="forte claro">Diário · talent_cloud_registros</text><text x="740" y="320" class="mini claro">a única porta de gravação · status, evidência e data de Brasília</text>
    <rect x="505" y="370" width="225" height="70" rx="12"/><text x="617" y="398" class="forte">talent_vagas</text><text x="617" y="418" class="mini">uma linha por vaga · ficha · dedup R1–R4</text>
    <rect x="750" y="370" width="225" height="70" rx="12" class="resumo"/><text x="862" y="398" class="forte">talent_vagas_resumo</text><text x="862" y="418" class="mini">o número único de todas as telas</text>
    <rect x="505" y="470" width="150" height="60" rx="12"/><text x="580" y="496" class="forte">Retomada</text><text x="580" y="515" class="mini">pg_cron 15 min</text>
    <rect x="670" y="470" width="150" height="60" rx="12"/><text x="745" y="496" class="forte">Portão</text><text x="745" y="515" class="mini">pausa · limites</text>
    <rect x="835" y="470" width="140" height="60" rx="12"/><text x="905" y="496" class="forte">Snapshot</text><text x="905" y="515" class="mini">back-office · 5 min</text>
    <text x="740" y="572" class="mini">Auth (Google, GitHub, e-mail, TOTP) · RLS em tudo · Vault · Edge: talent-envio, talent-widget</text>
  </g>

  <!-- executor -->
  <g class="cx robo">
    <rect x="230" y="420" width="200" height="190" rx="16"/>
    <text x="330" y="450" class="forte">Executor Gupy</text>
    <text x="330" y="474">GitHub Actions</text>
    <text x="330" y="496">9h25 · 12h25 · 15h25 · 18h25</text>
    <text x="330" y="518">Chrome + Playwright</text>
    <text x="330" y="540">até 6 vagas por vez</text>
    <text x="330" y="566" class="mini">entra pelo talent-envio (OIDC)</text>
    <text x="330" y="588" class="mini">custo: cota grátis do GitHub</text>
  </g>

  <!-- telas -->
  <g class="cx tela">
    <rect x="1040" y="50" width="180" height="96" rx="16"/><text x="1130" y="80" class="forte">App do titular</text><text x="1130" y="102">dassh.com.br/talent/app</text><text x="1130" y="124" class="mini">celular · Face ID</text>
    <rect x="1040" y="166" width="180" height="96" rx="16"/><text x="1130" y="196" class="forte">Portal</text><text x="1130" y="218">mesa de trabalho</text><text x="1130" y="240" class="mini">computador ≥ 1100 px</text>
    <rect x="1040" y="282" width="180" height="80" rx="16"/><text x="1130" y="312" class="forte">Widget iPhone</text><text x="1130" y="334" class="mini">talent-widget · só números</text>
    <rect x="1040" y="382" width="180" height="96" rx="16"/><text x="1130" y="412" class="forte">Back-office</text><text x="1130" y="434">/backoffice</text><text x="1130" y="456" class="mini">conta do app + autenticador</text>
    <rect x="1040" y="498" width="180" height="112" rx="16" class="plataforma"/><text x="1130" y="528" class="forte">Back-office DASSH</text><text x="1130" y="550">backoffice-h.dassh.com.br</text><text x="1130" y="572" class="mini">Cloudflare Worker</text><text x="1130" y="592" class="mini">Supabase homologação</text>
  </g>

  <!-- ligações -->
  <g class="lig">
    <path d="M180 130 H230" marker-end="url(#seta)"/>
    <path d="M180 250 H230" marker-end="url(#seta)"/>
    <path d="M430 110 H505" marker-end="url(#seta)"/>
    <path d="M430 230 H455 V122 H505" marker-end="url(#seta)"/>
    <path d="M725 100 H755" marker-end="url(#seta)"/>
    <path d="M820 130 L590 160" marker-end="url(#seta)"/>
    <path d="M865 130 L740 160" marker-end="url(#seta)"/>
    <path d="M900 130 V160" marker-end="url(#seta)"/>
    <path d="M735 230 V270" marker-end="url(#seta)"/>
    <path d="M740 340 V355 H617 V370" marker-end="url(#seta)"/>
    <path d="M730 405 H750" marker-end="url(#seta)"/>
    <path d="M505 215 H468 V392 H380 V418" marker-end="url(#seta)"/>
    <path d="M430 470 H450 V305 H503" marker-end="url(#seta)"/>
    <path d="M745 530 V548 H445 V560 H433" class="tracejada" marker-end="url(#seta)"/>
    <path d="M975 405 H1010 V98 H1040" marker-end="url(#seta)"/>
    <path d="M1010 214 H1040" marker-end="url(#seta)"/>
    <path d="M1010 322 H1040" marker-end="url(#seta)"/>
    <path d="M975 500 H1010 V430 H1040" marker-end="url(#seta)"/>
    <path d="M100 350 V650 H330 V610" class="tracejada" marker-end="url(#seta)"/>
  </g>
  <text x="215" y="668" class="mini nota">o executor entra na Gupy com a conta do titular (segredos do GitHub) e lê só os e-mails da Gupy</text>
</svg>`

  const CAMINHO = [
    ['1 · Radar', 'Coleta anúncios públicos de TI duas vezes por hora e grava em talent_cloud_radar.'],
    ['2 · Analista', 'A cada 15 min compara a vaga com o seu perfil: libera para a fila, manda para o Match, descarta ou marca como já inscrita em outro site. Vagas PcD sempre vão ao Match.'],
    ['3 · Match', 'Você desliza: quero ou não quero. O que você quer entra na fila do robô.'],
    ['4 · Portão', 'Em cada horário o GitHub pergunta ao banco se pode rodar (pausa, fila, limite do dia, teto do mês).'],
    ['5 · Executor', 'Entra na Gupy, preenche e envia. Teste, vídeo ou entrevista voltam para você. Pergunta sem resposta vira item em talent_perguntas.'],
    ['6 · Diário', 'Toda inscrição, com a evidência do portal, entra em talent_cloud_registros. Só conta como enviada com confirmação do portal.'],
    ['7 · Número único', 'O gatilho junta tudo em talent_vagas (uma linha por vaga) e o resumo alimenta app, portal, widget e Back-office.'],
  ]

  // ---------------------------------------------------------------- 3. linha do tempo
  const FASES = [
    { nome: 'Fase 1 · Chat e planilha', periodo: '20/10 a 28/10', cor: 'f1', itens: [
      ['20/10', 'Primeira sessão no chat: 14 candidaturas (C0001–C0016) e o primeiro relatório em PDF.'],
      ['21/10', 'O Motor passa a rodar de madrugada: 20 inscrições numa noite. Nasce o Acompanhamento (Gmail, Gupy, LinkedIn, Workday). Playbook v2: pretensão por vaga e só respostas verdadeiras.'],
      ['23/10', 'Escrita segura: o painel manda ordens aos agentes por uma fila de comandos, sem tocar no CSV.'],
      ['28/10', 'Plano de produto v2: a tese (motor + central por assinatura), estudo de mercado (HiGen, LazyApply, LoopCV) e a ideia do SaaS com o motor na nuvem.'],
    ] },
    { nome: 'Fase 2 · Central no notebook', periodo: '29/10 a 03/12', cor: 'f2', itens: [
      ['29/10', 'O projeto sai do OneDrive para D:\\Claude\\PortalVagas. A Central (FastAPI, porta 8765) vira oficial na V2, com telas para PC, iPad e celular.'],
      ['29/10', 'Link externo sob demanda (Cloudflare Tunnel) com senha, sessão assinada e bloqueio contra ataque.'],
      ['12/11', 'Começa a plataforma DASSH: DASSH Console (DASSH Code) e o site dassh.com.br.'],
      ['nov.', 'O motor roda pelo Agendador do Windows (Busca-API, Inscrições-Madrugada, Publicar-Web) e grava no CSV, que chegou a 334 linhas.'],
    ] },
    { nome: 'Fase 3 · Vira produto', periodo: '04/12 a 10/12', cor: 'f3', itens: [
      ['04/12', 'DASSH Talent no site: página do produto, app do assinante (painel cifrado, modo Fundador) e login com a conta DASSH (Google, GitHub, e-mail).'],
      ['09/12', 'Decisão: um único Supabase para a família DASSH (produção e homologação, sa-east-1). O back-office vira o console de administração da plataforma.'],
      ['10/12', 'Back-office DASSH no ar na Cloudflare (backoffice-h.dassh.com.br), com login e autenticador. DASSH Agente 0.4.'],
    ] },
    { nome: 'Fase 4 · Nuvem', periodo: '11/12 a 14/12', cor: 'f4', itens: [
      ['11/12', 'Repositório próprio DASSH-talent. O radar sai do notebook para o GitHub Actions e grava no Supabase com identidade OIDC.'],
      ['12/12', 'Regras escritas: respostas autorizadas, repescagem, lotes, Match, perfil versionado. Admin separado (talent/admin) com autenticador obrigatório; custos internos saem do app.'],
      ['14/12', 'Radar só de TI. Uma linha por vaga (talent_vagas) e o resumo único. Data sem hora vale o dia de Brasília.'],
    ] },
    { nome: 'Fase 5 · Fonte única e esteira', periodo: '15/12 a 22/12', cor: 'f5', itens: [
      ['15/12', 'Fonte única: o histórico do notebook (334 linhas) entra no banco. De 185 vagas / 48 enviadas para 466 / 262.'],
      ['15/12', 'Descoberto que o notebook ainda rodava tarefas antigas. Plano ponta a ponta com seis frentes (ficha, esteira, radar, app, Match, executor).'],
      ['16/12', 'Radar disparado pelo próprio banco (pg_cron). Esteira: Analista, Match, perguntas e retomada. Duplicatas juntadas por regra (R1–R4).'],
      ['16/12', 'App: ficha da vaga, Face ID, "manter conectado", número único em todas as telas, widget do iPhone. O modo Fundador vai para o back-office.'],
      ['16/12', 'Executor da Gupy no GitHub Actions, sem token guardado: entra logado, aperta "Começar" e "Responder agora" e chega às perguntas. Tarefas do notebook desativadas.'],
      ['17/12', 'Back-office do Talent em dassh.com.br/backoffice, no padrão do console da plataforma: mesma entrada e mesma sessão do app, autenticador obrigatório.'],
      ['22/12', 'Perfil profissional e primeiros passos guiados; aba Fazer por vaga, sem perguntas repetidas; pretensão calculada por cargo, regime e local; back-office mostra se o robô já enviou de verdade.'],
    ] },
  ]

  const NUMEROS = [
    ['14', 'candidaturas no primeiro dia (20/10)'],
    ['334', 'linhas no CSV do notebook (11/12)'],
    ['262', 'inscrições depois da fonte única (15/12)'],
    ['270', 'inscrições confirmadas (16/12)'],
    ['465', 'vagas únicas no banco (16/12)'],
    ['6', 'rotinas no pg_cron (22/12)'],
    ['4', 'Edge Functions'],
    ['0', 'tarefas rodando no notebook'],
  ]

  const PROXIMOS = [
    ['Agora', 'Primeiro envio real do robô próprio: até 22/12 ele chegou aos formulários, mas não concluiu nenhuma inscrição. Ensaio com 1 ou 2 vagas, leitura do registro e só então o ritmo normal.'],
    ['Back-office completo', 'Aplicação, banco, conexões, funções, assinaturas, acessos, domínios, agentes e pools num console só (o Talent entra no back-office da plataforma).'],
    ['Mais portais', 'LinkedIn, InfoJobs, Pandapé e Recrutei no executor, um de cada vez, com teste assistido.'],
    ['Produto', 'Multiusuário com convite, planos e franquias, checkout hospedado, push no iPhone e custos reais por assinante.'],
  ]

  // ---------------------------------------------------------------- montagem
  function montar() {
    const raiz = el('div', 'mapa-raiz')

    const p = secao('A proposta', 'Do plano de produto de 28/10 até hoje')
    p.append(el('p', 'mapa-tese', PROPOSTA.tese))
    const ul = el('div', 'mapa-regras')
    for (const [t, d] of PROPOSTA.regras) { const c = el('div', 'mapa-regra'); c.append(el('b', null, t), el('span', null, d)); ul.append(c) }
    p.append(ul)

    const i = secao('A infraestrutura hoje', 'Estado em 16/12/2026 · role para o lado no celular')
    const quadro = el('div', 'mapa-quadro'); quadro.innerHTML = SVG; i.append(quadro)
    const leg = el('div', 'mapa-legenda')
    for (const [cls, t] of [['nuvem', 'roda na nuvem'], ['reserva', 'reserva'], ['robo', 'robô'], ['tela', 'tela'], ['plataforma', 'plataforma DASSH']]) { const s = el('span', 'mapa-chip ' + cls, t); leg.append(s) }
    i.append(leg)

    const c = secao('O caminho de uma vaga', 'Do anúncio à inscrição confirmada')
    const ol = el('ol', 'mapa-caminho')
    for (const [t, d] of CAMINHO) { const li = el('li'); li.append(el('b', null, t), el('span', null, d)); ol.append(li) }
    c.append(ol)

    const n = secao('Em números')
    const g = el('div', 'grid')
    for (const [v, l] of NUMEROS) { const k = el('div', 'kpi'); k.append(el('b', null, v), el('span', null, l)); g.append(k) }
    n.append(g)

    const h = secao('Como começou e como evoluímos', 'De 20/10/2026 a 22/12/2026')
    for (const f of FASES) {
      const bloco = el('div', 'mapa-fase ' + f.cor)
      const cab = el('div', 'mapa-fase-cab'); cab.append(el('b', null, f.nome), el('span', 'faint small', f.periodo)); bloco.append(cab)
      const lista = el('ul', 'mapa-linha')
      for (const [d, t] of f.itens) { const li = el('li'); li.append(el('time', null, d), el('span', null, t)); lista.append(li) }
      bloco.append(lista); h.append(bloco)
    }

    const x = secao('O que vem')
    const ox = el('ol', 'mapa-caminho')
    for (const [t, d] of PROXIMOS) { const li = el('li'); li.append(el('b', null, t), el('span', null, d)); ox.append(li) }
    x.append(ox)

    raiz.append(p, i, c, n, h, x)
    return raiz
  }

  window.TalentMapa = { montar }
})()
