/* DASSH Talent — perfil profissional e configuração inicial: funções puras (testadas em Node).
   Perfil profissional = quem a pessoa é (talent_perfil_profissional). Busca = o que ela procura (talent_perfil_revisoes).
   Os níveis de busca NUNCA entram no perfil; a senioridade do perfil é a real. */
(function (raiz, fabrica) {
  const api = fabrica();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else raiz.TalentPerfilDados = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const NIVEIS = ['Júnior', 'Pleno', 'Sênior', 'Especialista', 'Coordenação', 'Supervisão', 'Arquitetura', 'Gerência'];
  const AREAS = ['Infraestrutura', 'Cloud', 'Segurança', 'DevOps', 'Redes', 'Suporte', 'Gestão de TI', 'Desenvolvimento', 'Dados', 'Inteligência Artificial', 'Avaliação de IA e Busca', 'Recursos Humanos', 'Administração', 'Finanças', 'Comercial', 'Marketing', 'Logística', 'Engenharia', 'Educação', 'Saúde', 'Jurídico', 'Atendimento e Varejo', 'Produção e Manutenção', 'Construção Civil', 'Alimentação', 'Serviços Gerais e Portaria', 'Design e Criação', 'Outras'];
  const AREAS_TI = ['Infraestrutura', 'Cloud', 'Segurança', 'DevOps', 'Redes', 'Suporte', 'Gestão de TI', 'Dados', 'Desenvolvimento', 'Inteligência Artificial'];
  // No onboarding a primeira pergunta é o setor (serve para qualquer profissão); a especialidade só aparece para Tecnologia.
  const EH_TI = a => AREAS_TI.includes(a) || a === 'Avaliação de IA e Busca';
  const SETORES = ['Tecnologia'].concat(AREAS.filter(a => !EH_TI(a) && a !== 'Outras'), 'Outras');
  const setorDe = a => !AREAS.includes(a) ? '' : EH_TI(a) ? 'Tecnologia' : a;
  const MODALIDADES = ['Remoto', 'Híbrido', 'Presencial'];
  const NIVEIS_IDIOMA = ['Básico', 'Intermediário', 'Avançado', 'Fluente', 'Nativo'];
  const ESTADOS = { AC: 'acre', AL: 'alagoas', AP: 'amapa', AM: 'amazonas', BA: 'bahia', CE: 'ceara', DF: 'distrito federal', ES: 'espirito santo', GO: 'goias', MA: 'maranhao', MT: 'mato grosso', MS: 'mato grosso do sul', MG: 'minas gerais', PA: 'para', PB: 'paraiba', PR: 'parana', PE: 'pernambuco', PI: 'piaui', RJ: 'rio de janeiro', RN: 'rio grande do norte', RS: 'rio grande do sul', RO: 'rondonia', RR: 'roraima', SC: 'santa catarina', SP: 'sao paulo', SE: 'sergipe', TO: 'tocantins' };
  const UFS = Object.keys(ESTADOS);

  const sem = s => String(s == null ? '' : s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  const limpa = (s, max) => String(s == null ? '' : s).replace(/\s+/g, ' ').trim().slice(0, max || 300);
  const unicos = (lista, chave) => { const out = [], vistos = new Set(); for (const x of lista || []) { const k = chave ? chave(x) : sem(x); if (x != null && x !== '' && !vistos.has(k)) { vistos.add(k); out.push(x); } } return out; };

  // ---------------------------------------------------------------- leitura de currículo / LinkedIn
  const SECOES = {
    contato: ['contato', 'contact', 'contatos', 'informacoes de contato', 'dados pessoais', 'dados de contato'],
    resumo: ['resumo', 'summary', 'about', 'sobre', 'sobre mim', 'perfil profissional', 'objetivo', 'objetivo profissional', 'resumo profissional', 'apresentacao', 'perfil'],
    experiencias: ['experiencia', 'experience', 'experiencias', 'experiencia profissional', 'experiencias profissionais', 'historico profissional', 'professional experience', 'work experience', 'experiencia de trabalho'],
    formacao: ['formacao academica', 'formacao', 'education', 'educacao', 'escolaridade', 'formacao escolar'],
    certificacoes: ['licencas e certificados', 'licenses & certifications', 'licenses and certifications', 'certifications', 'certificacoes', 'certificados', 'certificacao', 'cursos e certificacoes', 'certificacoes e cursos'],
    competencias: ['competencias', 'skills', 'principais competencias', 'top skills', 'habilidades', 'conhecimentos', 'conhecimentos tecnicos', 'competencias tecnicas', 'tecnologias', 'hard skills'],
    idiomas: ['idiomas', 'languages', 'idioma', 'language', 'linguas'],
    outros: ['honors-awards', 'honors & awards', 'premios', 'premios e reconhecimentos', 'publications', 'publicacoes', 'projetos', 'projects', 'voluntariado', 'volunteer experience', 'interesses', 'referencias', 'cursos', 'courses', 'patents', 'patentes']
  };
  function secaoDe(linha) {
    const s = sem(linha).replace(/[:：]\s*$/, '').trim();
    if (!s || s.length > 40) return null;
    for (const [k, lista] of Object.entries(SECOES)) if (lista.includes(s)) return k;
    return null;
  }
  const MESES = { jan: 1, fev: 2, feb: 2, mar: 3, abr: 4, apr: 4, mai: 5, may: 5, jun: 6, jul: 7, ago: 8, aug: 8, set: 9, sep: 9, out: 10, oct: 10, nov: 11, dez: 12, dec: 12 };
  const ATUAL = /^(o momento|momento|presente|present|atual|atualmente|hoje|current|now|ate o momento|ate hoje|o presente)$/;
  // "janeiro de 2020", "jan/2020", "01/2020", "2020", "January 2020" → '2020-01' | '2020' | 'atual' | null
  function dataDe(t) {
    const s = sem(t).replace(/\.$/, '');
    if (ATUAL.test(s)) return 'atual';
    let m = /^(\d{1,2})[\/.-](\d{4})$/.exec(s); if (m && +m[1] >= 1 && +m[1] <= 12) return m[2] + '-' + String(m[1]).padStart(2, '0');
    m = /^(\d{4})$/.exec(s); if (m) return m[1];
    m = /^([a-z]{3})[a-z]*\.?(?:\s+de|\s*\/|\s*-)?\s*(\d{4})$/.exec(s); if (m && MESES[m[1]]) return m[2] + '-' + String(MESES[m[1]]).padStart(2, '0');
    return null;
  }
  // Linha que é só um período: "janeiro de 2020 - o momento (4 anos)", "2018 – 2020", "Jan/2019 a Dez/2021".
  function periodoDe(linha) {
    const s = String(linha || '').replace(/\([^)]*\)/g, ' ').replace(/·.*$/, '').replace(/\s+/g, ' ').trim();
    if (!s || s.length > 60) return null;
    const partes = s.split(/\s+[-–—]\s+|\s*[–—]\s*|\s+(?:a|até|ate|to)\s+/i).map(x => x.trim()).filter(Boolean);
    if (partes.length !== 2) return null;
    const ini = dataDe(partes[0]), fim = dataDe(partes[1]);
    if (!ini || ini === 'atual' || !fim) return null;
    return { inicio: ini, fim: fim === 'atual' ? '' : fim, atual: fim === 'atual' };
  }
  const soDuracao = l => /^(\d+\s+(anos?|years?|mes(es)?|months?|yrs?|mos?)\s*(e|and)?\s*)+$/.test(sem(l));
  const NAO_NOME = /\b(certified|certifica|certificate|administrator|associate|foundation|professional|specialist|engineer|developer|manager|analyst|analista|engenheir|desenvolvedor|gerente|coordenador|tecnico|técnico|consultor|especialista|diretor|supervisor|arquitet|assistente|auxiliar|estagi|universidade|faculdade|escola|instituto|ltda|s\.a\.)/i;
  const pareceNome = l => { const p = String(l).trim().split(/\s+/); return !NAO_NOME.test(l) && l.length <= 60 && p.length >= 2 && p.length <= 6 && !/\d|@|:|\//.test(l) && p.every(w => /^[A-ZÀ-Ý][\p{L}'.-]*$/u.test(w) || /^(da|de|do|das|dos|e|van|von|del)$/.test(w)); };
  const pareceLocal = l => { const s = sem(l); if (s.length > 80 || /@|https?:|www\.|:/.test(s) || /\.$/.test(s)) return false; return /\b(brasil|brazil|remoto|remote|regiao|area metropolitana|metropolitan area)\b/.test(s) || /,\s*([a-z]{2}|[a-z ]{3,})$/.test(s) && s.split(',').length <= 4 && s.split(' ').length <= 9 || /\b(ac|al|ap|am|ba|ce|df|es|go|ma|mt|ms|mg|pa|pb|pr|pe|pi|rj|rn|rs|ro|rr|sc|sp|se|to)$/.test(s) && s.split(' ').length <= 6; };
  // Linhas que nunca viram nome nem título: contato, endereço, idade, estado civil, documentos.
  const DADO_PESSOAL = /^(tel|telefone|telefones|cel|celular|whatsapp|fone|e-?mail|endereco|rua|av|avenida|travessa|bairro|cep|data de nascimento|nascimento|idade|estado civil|nacionalidade|cpf|rg|cnh|habilitacao)\b\.?|\b(brasileir[oa]|solteir[oa]|casad[oa]|divorciad[oa]|viuv[oa])\b|^\d{1,2} anos\b|^\(?\d{2}\)?\s?9?\d{4}[- ]?\d{4}/;
  const pareceContato = l => /@|https?:\/\/|www\.|linkedin\.com|github\.com|^\+?\d[\d ()-]{7,}$|\((linkedin|mobile|celular|home|work|company|personal)\)/i.test(l) || DADO_PESSOAL.test(sem(l));
  // "Rio de Janeiro, Rio de Janeiro, Brasil" | "Niterói, RJ" → { cidade, uf }
  function localDe(texto) {
    const partes = String(texto || '').split(/[,\-–]/).map(x => x.trim()).filter(x => x && !/^(brasil|brazil)$/i.test(x));
    let uf = '';
    for (let i = 1; i < partes.length; i++) {
      const s = sem(partes[i]).replace(/^(estado d[eo] |state of )/, '');
      if (/^[a-z]{2}$/.test(s) && ESTADOS[s.toUpperCase()]) { uf = s.toUpperCase(); break; }
      const k = UFS.find(u => ESTADOS[u] === s); if (k) { uf = k; break; }
    }
    let cidade = partes[0] || '';
    if (/area metropolitana|metropolitan area|regiao/i.test(sem(cidade))) cidade = cidade.replace(/^(região|regiao|área metropolitana d[eo]|area metropolitana d[eo])\s*/i, '').replace(/\s*(metropolitan area|e região|e regiao)$/i, '').trim();
    if (!uf) { const k = UFS.find(u => ESTADOS[u] === sem(cidade)); if (k && partes.length === 1) uf = k; }
    if (/^[A-Z]{2}$/.test(cidade) && ESTADOS[cidade]) cidade = '';
    return { cidade: limpa(cidade, 120), uf };
  }
  function links(linhas) {
    const t = linhas.join(' ').replace(/\s*\n\s*/g, ' ');
    const out = { linkedin_url: '', github_url: '', site_url: '' };
    // O PDF do LinkedIn quebra o endereço em duas linhas: junta pedaços sem espaço.
    const li = /(?:https?:\/\/)?(?:[a-z]{2,3}\.)?linkedin\.com\/in\/([A-Za-z0-9\-_%]+)(?:\s+([A-Za-z0-9\-_%]+)(?=\s*\(LinkedIn\)))?/i.exec(t);
    if (li) out.linkedin_url = 'https://www.linkedin.com/in/' + li[1] + (li[2] || '');
    const gh = /(?:https?:\/\/)?(?:www\.)?github\.com\/([A-Za-z0-9\-_]+)/i.exec(t);
    if (gh) out.github_url = 'https://github.com/' + gh[1];
    for (const m of t.matchAll(/\b(https?:\/\/[^\s()]+|www\.[^\s()]+\.[a-z]{2,}[^\s()]*)/gi)) {
      if (/linkedin\.com|github\.com/i.test(m[1])) continue;
      out.site_url = (/^https?:/i.test(m[1]) ? m[1] : 'https://' + m[1]).replace(/[.,;]$/, ''); break;
    }
    return out;
  }
  const NIVEL_EN = [[/native|bilingual|nativo|bilingue|materna/, 'Nativo'], [/full professional|fluente|fluent|proficiente/, 'Fluente'], [/professional working|avancado|advanced/, 'Avançado'], [/limited working|intermediario|intermediate/, 'Intermediário'], [/elementary|basico|basic|iniciante/, 'Básico']];
  function idiomasDe(linhas) {
    const out = [];
    for (const l of linhas) {
      for (const pedaco of l.split(/[;,•|]/)) {
        const m = /^\s*([\p{L} ]{2,30}?)\s*(?:[(\-–:·]\s*([^)]*)\)?)?\s*$/u.exec(pedaco);
        if (!m) continue;
        const idioma = limpa(m[1], 40); if (!idioma || idioma.split(' ').length > 3) continue;
        const s = sem(m[2] || ''); const nv = (NIVEL_EN.find(([r]) => r.test(s)) || [])[1] || '';
        out.push({ idioma: idioma[0].toUpperCase() + idioma.slice(1), nivel: nv });
      }
    }
    return unicos(out, x => sem(x.idioma)).slice(0, 12);
  }
  function competenciasDe(linhas) {
    return unicos(linhas.flatMap(l => l.split(/[,;•|·]|\s{2,}/)).map(x => limpa(x.replace(/^[-–*]\s*/, ''), 60)).filter(x => x.length >= 2 && x.split(' ').length <= 6 && !/\.$/.test(x))).slice(0, 50);
  }
  function certificacoesDe(linhas, fonte) {
    const out = [];
    for (const l of linhas) {
      const s = sem(l), ult = out[out.length - 1];
      let m = /^(?:emitido em|emitida em|issued|emissao)\s*:?\s*(.+?)(?:\s*[·-]\s*(?:expira em|expires|validade|valida ate)\s*:?\s*(.+))?$/i.exec(s);
      if (m && ult) { const d = dataDe(m[1].replace(/ de /, ' ')); if (d && d !== 'atual') ult.obtida_em = d; if (m[2]) { const v = dataDe(m[2].replace(/ de /, ' ')); if (v && v !== 'atual') ult.valida_ate = v; } continue; }
      m = /^(?:expira em|expires|validade|valida ate)\s*:?\s*(.+)$/.exec(s);
      if (m && ult) { const v = dataDe(m[1].replace(/ de /, ' ')); if (v && v !== 'atual') ult.valida_ate = v; continue; }
      m = /^(?:codigo da credencial|credential id|id da credencial|codigo)\s*:?\s*(.+)$/.exec(s);
      if (m && ult) { ult.codigo = limpa(l.slice(l.length - m[1].length), 80); continue; }
      let nome = l, emissor = '', obtida = '';
      const ano = /\((?:[^)]*?)(\d{4})\)\s*$/.exec(nome); if (ano) { obtida = ano[1]; nome = nome.slice(0, ano.index).trim(); }
      const sep = fonte !== 'linkedin' && /\s+[-–—|·]\s+/.exec(nome); if (sep) { emissor = nome.slice(sep.index + sep[0].length); nome = nome.slice(0, sep.index); }
      nome = limpa(nome.replace(/^[-–*•]\s*/, ''), 160); if (nome.length < 2) continue;
      out.push({ nome, emissor: limpa(emissor, 120), obtida_em: obtida, valida_ate: '', codigo: '' });
    }
    return unicos(out, x => sem(x.nome)).slice(0, 40);
  }
  function formacaoDe(linhas) {
    const out = []; let atual = null;
    const anos = l => { const m = /(\d{4})\s*[-–—]\s*(\d{4}|atual|presente|present|o momento)?/i.exec(l) || /\((\d{4})\)/.exec(l); return m ? { inicio: m[1] || '', fim: m[2] && /\d{4}/.test(m[2]) ? m[2] : '' } : null; };
    for (const l of linhas) {
      const a = anos(l), temGrau = /·|\b(bacharel|licenciatura|tecnologo|tecnólogo|mba|mestrado|doutorado|pos-graduacao|pós-graduação|especializacao|especialização|graduacao|graduação|tecnico|técnico|bachelor|master|degree|curso)\b/i.test(l);
      if (atual && !atual.curso && (a || temGrau)) {
        atual.curso = limpa(l.replace(/·?\s*\(?\d{4}\s*[-–—]?\s*(\d{4}|atual|presente|present)?\)?/i, '').replace(/[·,\s]+$/, ''), 160);
        if (a) { atual.inicio = a.inicio; atual.fim = a.fim; } continue;
      }
      if (a && temGrau && !atual) { out.push({ instituicao: '', curso: limpa(l.replace(/\(?\d{4}.*$/, ''), 160), inicio: a.inicio, fim: a.fim }); continue; }
      if (soDuracao(l)) continue;
      atual = { instituicao: limpa(l, 160), curso: '', inicio: a ? a.inicio : '', fim: a ? a.fim : '' }; out.push(atual);
      if (a && temGrau) atual = null;
    }
    // Linha de curso que ficou sem instituição seguida de outra: mantém como está.
    return out.filter(f => f.instituicao || f.curso).slice(0, 20);
  }
  // Currículos brasileiros comuns: "Empresa: X", "Cargo: Y", "Período: 03/2019 a 05/2022" e "Empresa X (03/2019 - 05/2022)".
  const MES_ANO = '(?:\\d{1,2}[\\/.-]\\d{4}|[A-Za-zçÇ]{3,9}\\.?(?:\\s+de\\s+|\\s*[\\/-]\\s*|\\s+)\\d{4}|\\d{4})';
  const FIM_LINHA = new RegExp('^(.{3,90}?)\\s*(?:[(|·,•]|\\s[-–—])\\s*(' + MES_ANO + '\\s*(?:-|–|—|a|até|ate)\\s*(?:' + MES_ANO + '|atual|atualmente|presente|o momento|momento|hoje))\\s*\\)?\\.?$', 'i');
  function arrumarExperiencia(linhas) {
    const out = []; let bloco = null;
    const fechar = () => { if (!bloco) return; if (bloco.periodo) { if (bloco.empresa) out.push(bloco.empresa); out.push(bloco.cargo || 'Cargo não informado', bloco.periodo); } else out.push(...bloco.cruas); bloco = null; };
    for (const l of linhas) {
      const m = /^(empresa|cargo|fun[cç][aã]o|per[ií]odo|data)\s*:\s*(.+)$/i.exec(l);
      if (m) {
        const k = sem(m[1]), c = k === 'empresa' ? 'empresa' : k === 'cargo' || k === 'funcao' ? 'cargo' : 'periodo';
        if (bloco && bloco[c]) fechar(); bloco = bloco || { cruas: [] };
        bloco[c] = m[2]; bloco.cruas.push(l); continue;
      }
      if (bloco) fechar();
      const f = !periodoDe(l) && FIM_LINHA.exec(l);
      if (f && periodoDe(f[2])) out.push(f[1].replace(/[\s(|·,•–—-]+$/, ''), f[2]); else out.push(l.replace(/^(atividades|principais atividades|atribui[cç][oõ]es)\s*:\s*/i, ''));
    }
    fechar(); return out.filter(Boolean);
  }
  function experienciasDe(linhas, fonte) {
    if (fonte !== 'linkedin') linhas = arrumarExperiencia(linhas);
    const datas = []; linhas.forEach((l, i) => { const p = periodoDe(l); if (p) datas.push({ i, p }); });
    const out = []; let empresaAnterior = '', fimCabecalhoAnterior = -1;
    const cabe = [];
    datas.forEach((d, k) => {
      const ti = d.i - 1; if (ti <= fimCabecalhoAnterior) return;
      let cargo = linhas[ti], empresa = '', inicio = ti;
      // Currículo comum: "Cargo - Empresa" na mesma linha.
      const sepLinha = fonte !== 'linkedin' && /\s+(?:[-–—|@])\s+/.exec(cargo);
      if (sepLinha) { empresa = cargo.slice(sepLinha.index + sepLinha[0].length); cargo = cargo.slice(0, sepLinha.index); }
      let ci = ti - 1; if (ci > fimCabecalhoAnterior && soDuracao(linhas[ci])) ci--;
      const cand = ci > fimCabecalhoAnterior ? linhas[ci] : '';
      const ehDescricaoAnterior = k > 0 && ci > fimCabecalhoAnterior + 1 && cand.length > 70;
      const fimFrase = /[.;]$/.test(cand) && !/\b(s\.\s?a|ltda|inc|corp|co|me|eireli|ltd|llc)\.$/i.test(cand);
      if (empresa) { /* já veio na linha do cargo */ }
      else if (cand && cand.length <= 80 && !fimFrase && !pareceLocal(cand) && !ehDescricaoAnterior && !/:/.test(cand)) { empresa = cand; inicio = ci; }
      else if (fonte === 'linkedin') empresa = empresaAnterior;
      const sep = !empresa && /\s+(?:[-–—|@]|at|na|no|em)\s+/.exec(cargo);
      if (sep) { empresa = cargo.slice(sep.index + sep[0].length); cargo = cargo.slice(0, sep.index); }
      let fimCab = d.i; let local = '';
      if (linhas[d.i + 1] && pareceLocal(linhas[d.i + 1]) && !periodoDe(linhas[d.i + 2] || '') ) { local = linhas[d.i + 1]; fimCab = d.i + 1; }
      cabe.push({ inicio, fimCab });
      empresaAnterior = empresa; fimCabecalhoAnterior = fimCab;
      out.push({ empresa: limpa(empresa, 160), cargo: limpa(cargo, 160), inicio: d.p.inicio, fim: d.p.fim, atual: d.p.atual, local: limpa(local, 120), descricao: '', tecnologias: [] });
    });
    out.forEach((e, k) => {
      const de = cabe[k].fimCab + 1, ate = k + 1 < cabe.length ? cabe[k + 1].inicio : linhas.length;
      const desc = linhas.slice(de, ate).filter(l => !soDuracao(l));
      e.descricao = desc.join('\n').slice(0, 2000);
      const tec = /(?:tecnologias|technologies|stack|ferramentas|skills|competências|competencias)\s*:\s*(.+)$/i.exec(desc.join(' '));
      if (tec) e.tecnologias = competenciasDe([tec[1]]).slice(0, 20);
    });
    return out.slice(0, 30);
  }
  function analisarCurriculo(texto, fonte) {
    fonte = fonte === 'linkedin' ? 'linkedin' : 'curriculo';
    const linhas = String(texto || '').replace(/\r/g, '').split('\n')
      .map(l => l.replace(/[\u00a0\t]+/g, ' ').replace(/\s+/g, ' ').trim())
      .filter(l => l && !/^(page|pagina|página)\s+\d+\s+(of|de)\s+\d+$/i.test(l));
    const blocos = [{ tipo: 'topo', linhas: [] }];
    for (const l of linhas) { const s = secaoDe(l); if (s) blocos.push({ tipo: s, linhas: [] }); else blocos[blocos.length - 1].linhas.push(l); }
    const r = { nome_exibicao: '', titulo: '', cargo_atual: '', empresa_atual: '', cidade: '', uf: '', resumo: '', experiencias: [], formacao: [], certificacoes: [], idiomas: [], competencias: [], linkedin_url: '', github_url: '', site_url: '' };
    // Cabeçalho: no currículo comum fica no topo; no PDF do LinkedIn vem depois da coluna lateral (contato, competências…).
    let cab = [];
    const topo = blocos[0].linhas.filter(l => !pareceContato(l));
    const principal = blocos.findIndex(b => b.tipo === 'resumo' || b.tipo === 'experiencias');
    if (topo.length) { cab = topo.slice(0, 5); }
    else if (principal > 1) {
      const antes = blocos[principal - 1].linhas, ini = Math.max(0, antes.length - 6);
      // O nome é a linha seguida (em até 3 linhas) do local; sem local, a primeira que parece nome.
      // Nome, título e local: procura o local e olha 2, 1 e 3 linhas acima dele.
      let iNome = -1;
      for (let L = antes.length - 1; L > ini && iNome < 0; L--) if (pareceLocal(antes[L])) for (const d of [2, 1, 3]) if (L - d >= ini && pareceNome(antes[L - d])) { iNome = L - d; break; }
      if (iNome < 0) iNome = antes.findIndex((l, i) => i >= ini && pareceNome(l));
      if (iNome >= 0) { cab = antes.slice(iNome); antes.length = iNome; }
    }
    if (cab.length) {
      const iNome = cab.findIndex(pareceNome); const resto = cab.slice(iNome >= 0 ? iNome + 1 : 0);
      if (iNome >= 0) r.nome_exibicao = limpa(cab[iNome], 160);
      const iLocal = resto.findIndex(pareceLocal);
      const tit = (iLocal >= 0 ? resto.slice(0, iLocal) : resto.slice(0, 1)).filter(l => !pareceContato(l));
      r.titulo = limpa(tit.join(' '), 220);
      if (iLocal >= 0) Object.assign(r, localDe(resto[iLocal]));
    }
    for (const b of blocos) {
      if (b.tipo === 'resumo') r.resumo = (r.resumo ? r.resumo + '\n' : '') + b.linhas.join(' ').slice(0, 3000);
      else if (b.tipo === 'experiencias') r.experiencias = r.experiencias.concat(experienciasDe(b.linhas, fonte));
      else if (b.tipo === 'formacao') r.formacao = r.formacao.concat(formacaoDe(b.linhas));
      else if (b.tipo === 'certificacoes') r.certificacoes = r.certificacoes.concat(certificacoesDe(b.linhas, fonte));
      else if (b.tipo === 'competencias') r.competencias = unicos(r.competencias.concat(competenciasDe(b.linhas)));
      else if (b.tipo === 'idiomas') r.idiomas = r.idiomas.concat(idiomasDe(b.linhas));
    }
    r.resumo = r.resumo.slice(0, 3000);
    Object.assign(r, links(linhas));
    const atual = r.experiencias.find(e => e.atual) || null;
    if (atual) { r.cargo_atual = atual.cargo; r.empresa_atual = atual.empresa; }
    if (!r.titulo && atual) r.titulo = atual.cargo + (atual.empresa ? ' na ' + atual.empresa : '');
    r.origem = {};
    for (const [k, v] of Object.entries(r)) if (k !== 'origem' && (Array.isArray(v) ? v.length : v)) r.origem[k] = fonte;
    return r;
  }
  // Quantos itens foram achados (para a tela "Encontramos isto, confira").
  function resumoAchado(a) {
    const n = (a.experiencias || []).length + (a.formacao || []).length + (a.certificacoes || []).length + (a.idiomas || []).length + (a.competencias || []).length;
    return { campos: ['nome_exibicao', 'titulo', 'cidade', 'resumo'].filter(k => a[k]).length, itens: n, vazio: !n && !a.nome_exibicao && !a.resumo && !a.titulo };
  }

  // ---------------------------------------------------------------- perfil profissional
  const PERFIL_VAZIO = () => ({ nome_exibicao: '', titulo: '', cargo_atual: '', empresa_atual: '', cidade: '', uf: '', resumo: '', experiencias: [], formacao: [], certificacoes: [], idiomas: [], competencias: [], linkedin_url: '', github_url: '', site_url: '', foto_url: '', senioridade: null, area_principal: null, origem: {} });
  const ESCALARES = ['nome_exibicao', 'titulo', 'cargo_atual', 'empresa_atual', 'cidade', 'uf', 'resumo', 'linkedin_url', 'github_url', 'site_url'];
  const chaveExp = e => sem(e.cargo) + '|' + sem(e.empresa) + '|' + (e.inicio || '');
  // Junta o que veio do arquivo com o perfil. `usar` diz quais grupos aplicar (todos por padrão).
  function mesclar(perfil, achado, usar) {
    const p = Object.assign(PERFIL_VAZIO(), perfil || {}); const o = Object.assign({}, p.origem || {});
    const quer = k => !usar || usar[k] !== false;
    for (const k of ESCALARES) if (quer(k) && achado[k]) { p[k] = achado[k]; o[k] = (achado.origem || {})[k] || 'voce'; }
    const listas = { experiencias: chaveExp, formacao: f => sem(f.instituicao) + '|' + sem(f.curso), certificacoes: c => sem(c.nome), idiomas: i => sem(i.idioma), competencias: c => sem(c) };
    for (const [k, chave] of Object.entries(listas)) if (quer(k) && (achado[k] || []).length) { p[k] = unicos((p[k] || []).concat(achado[k]), chave); o[k] = (achado.origem || {})[k] || 'voce'; }
    p.origem = o; return p;
  }
  // Situação de uma certificação: 'valida' | 'vencida' | 'sem_validade'. Validade em mês vale até o fim do mês.
  function situacaoCert(c, hoje) {
    const v = String((c && c.valida_ate) || '').trim(); if (!v) return 'sem_validade';
    const h = String(hoje || new Date().toISOString().slice(0, 10));
    const fim = /^\d{4}$/.test(v) ? v + '-12-31' : /^\d{4}-\d{2}$/.test(v) ? v + '-31' : v;
    return fim >= h ? 'valida' : 'vencida';
  }
  const MES_NOME = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
  function dataCurta(d) { const m = /^(\d{4})(?:-(\d{2}))?/.exec(String(d || '')); if (!m) return ''; return m[2] ? MES_NOME[+m[2] - 1] + ' ' + m[1] : m[1]; }
  function periodoTexto(e) { const a = dataCurta(e.inicio), b = e.atual ? 'atual' : dataCurta(e.fim); return a ? a + (b ? ' – ' + b : '') : b; }
  function duracao(e, hoje) {
    const ini = /^(\d{4})(?:-(\d{2}))?/.exec(e.inicio || ''); if (!ini) return '';
    const fimS = e.atual ? String(hoje || new Date().toISOString()).slice(0, 7) : e.fim; const fim = /^(\d{4})(?:-(\d{2}))?/.exec(fimS || ''); if (!fim) return '';
    // Só o ano, sem o mês: não dá para contar meses, então a conta é aproximada.
    if (!ini[2] || !fim[2]) { const n = +fim[1] - +ini[1]; return n > 0 ? 'cerca de ' + n + (n === 1 ? ' ano' : ' anos') : ''; }
    const meses = (+fim[1] - +ini[1]) * 12 + (+fim[2] - +ini[2]) + 1; if (meses <= 0) return '';
    const a = Math.floor(meses / 12), m = meses % 12;
    return [a ? a + (a === 1 ? ' ano' : ' anos') : '', m ? m + (m === 1 ? ' mês' : ' meses') : ''].filter(Boolean).join(' e ');
  }
  // Experiências ao mesmo tempo são normais (emprego + consultoria): dizemos com quem foi, e o tempo total conta cada mês uma vez só.
  // Meses contados como [início, fim). Só o ano: usa janeiro, e o resultado passa a ser aproximado.
  function faixaMeses(e, hoje) {
    const d = s => /^(\d{4})(?:-(\d{2}))?/.exec(String(s || '')), a = d(e.inicio), b = d(e.atual ? String(hoje || new Date().toISOString()).slice(0, 7) : e.fim); if (!a || !b) return null;
    const ini = +a[1] * 12 + (a[2] ? +a[2] - 1 : 0), fim = +b[1] * 12 + (b[2] ? +b[2] : 0); return fim > ini ? { ini, fim, exato: !!(a[2] && b[2]) } : null;
  }
  // Empresas da outra ponta, na experiência que começou depois. Um mês em comum é só a troca de emprego.
  function emParalelo(exps, i, hoje) {
    const eu = faixaMeses(exps[i], hoje); if (!eu) return [];
    return unicos(exps.filter((o, j) => { const f = j !== i && sem(o.empresa) !== sem(exps[i].empresa) && faixaMeses(o, hoje); return f && Math.min(f.fim, eu.fim) - Math.max(f.ini, eu.ini) >= 2 && (f.ini < eu.ini || (f.ini === eu.ini && j < i)); }).map(o => o.empresa).filter(Boolean));
  }
  function tempoTotal(exps, hoje) {
    const fs = (exps || []).map(e => faixaMeses(e, hoje)).filter(Boolean).sort((a, b) => a.ini - b.ini); let n = 0, ate = -1;
    for (const f of fs) { if (f.fim > ate) { n += f.fim - Math.max(f.ini, ate); ate = f.fim; } }
    if (!n) return ''; const a = Math.floor(n / 12), m = n % 12, anos = x => x + (x === 1 ? ' ano' : ' anos');
    if (fs.some(f => !f.exato)) return 'cerca de ' + anos(Math.max(1, Math.round(n / 12)));
    return [a ? anos(a) : '', m ? m + (m === 1 ? ' mês' : ' meses') : ''].filter(Boolean).join(' e ');
  }
  // Texto das colunas antigas da busca (lidas pelos agentes). Mantém os agentes enxergando o perfil íntegro.
  function identidadeTexto(p) {
    p = Object.assign(PERFIL_VAZIO(), p || {});
    const exps = (p.experiencias || []).map(e => '- ' + [e.cargo, e.empresa].filter(Boolean).join(', ') + (periodoTexto(e) ? ' (' + periodoTexto(e) + ')' : '') + ((e.tecnologias || []).length ? ': ' + e.tecnologias.join(', ') : ''));
    let resumo = [p.titulo, p.resumo].filter(Boolean).join('\n\n');
    if (exps.length) resumo += (resumo ? '\n\n' : '') + 'Experiência:\n' + exps.join('\n');
    const form = (p.formacao || []).map(f => [f.curso, f.instituicao].filter(Boolean).join(' — ') + (f.inicio || f.fim ? ' (' + [f.inicio, f.fim].filter(Boolean).join('–') + ')' : '')).join('\n');
    const certs = (p.certificacoes || []).map(c => [c.nome, c.emissor].filter(Boolean).join(' — ') + (c.valida_ate ? ' (válida até ' + dataCurta(c.valida_ate) + ')' : c.obtida_em ? ' (' + dataCurta(c.obtida_em) + ')' : '')).join('\n');
    const idi = (p.idiomas || []).map(i => i.idioma + (i.nivel ? ' (' + i.nivel + ')' : ''));
    const comp = (p.competencias || []).join(', ') + (idi.length ? ((p.competencias || []).length ? '\n' : '') + 'Idiomas: ' + idi.join(', ') : '');
    return { nome: limpa(p.nome_exibicao, 160), resumo: resumo.slice(0, 3000), formacao: form.slice(0, 2000), certificacoes: certs.slice(0, 3000), competencias: comp.slice(0, 4000) };
  }
  // Colunas aceitas pela tabela talent_perfil_profissional (o resto é descartado antes de gravar).
  function perfilParaGravar(p) {
    p = Object.assign(PERFIL_VAZIO(), p || {});
    const url = u => /^https:\/\/[^\s]{3,300}$/i.test(String(u || '').trim()) ? String(u).trim() : null;
    const txt = (v, m) => limpa(v, m) || null;
    return {
      nome_exibicao: txt(p.nome_exibicao, 160), titulo: txt(p.titulo, 220), cargo_atual: txt(p.cargo_atual, 160), empresa_atual: txt(p.empresa_atual, 160),
      cidade: txt(p.cidade, 120), uf: UFS.includes(p.uf) ? p.uf : null, resumo: String(p.resumo || '').trim().slice(0, 3000) || null,
      experiencias: (p.experiencias || []).slice(0, 50).map(e => ({ empresa: limpa(e.empresa, 160), cargo: limpa(e.cargo, 160), inicio: e.inicio || '', fim: e.atual ? '' : (e.fim || ''), atual: !!e.atual, local: limpa(e.local, 120), descricao: String(e.descricao || '').slice(0, 2000), tecnologias: (e.tecnologias || []).slice(0, 30).map(t => limpa(t, 60)) })),
      formacao: (p.formacao || []).slice(0, 30).map(f => ({ instituicao: limpa(f.instituicao, 160), curso: limpa(f.curso, 160), inicio: limpa(f.inicio, 10), fim: limpa(f.fim, 10) })),
      certificacoes: (p.certificacoes || []).slice(0, 60).map(c => ({ nome: limpa(c.nome, 160), emissor: limpa(c.emissor, 120), obtida_em: limpa(c.obtida_em, 10), valida_ate: limpa(c.valida_ate, 10), codigo: limpa(c.codigo, 80) })),
      idiomas: (p.idiomas || []).slice(0, 20).map(i => ({ idioma: limpa(i.idioma, 40), nivel: NIVEIS_IDIOMA.includes(i.nivel) ? i.nivel : '' })),
      competencias: unicos((p.competencias || []).map(c => limpa(c, 60)).filter(Boolean)).slice(0, 100),
      linkedin_url: url(p.linkedin_url), github_url: url(p.github_url), site_url: url(p.site_url), foto_url: url(p.foto_url),
      senioridade: NIVEIS.includes(p.senioridade) ? p.senioridade : null, area_principal: AREAS.includes(p.area_principal) ? p.area_principal : null,
      origem: Object.fromEntries(Object.entries(p.origem || {}).filter(([, v]) => ['curriculo', 'linkedin', 'voce'].includes(v)))
    };
  }
  // O que um recrutador poderia ver. Lista do que ENTRA (campo novo nasce privado) e contato escrito no meio do texto é ocultado.
  // Hoje serve só à prévia do próprio dono; nada é publicado.
  const CONTATO = [/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g, /(?:\bwa\.me|\bapi\.whatsapp\.com)\/\S+/gi, /(?<![\d.,])\d{3}\.\d{3}\.\d{3}-\d{2}(?!\d)/g, /(?<![\d.,/])(?:\+?55[ .-]?)?(?:\(\d{2}\)|\d{2})[ .-]?9?[ .-]?\d{4}[ .-]?\d{4}(?![\d])/g];
  const semContato = t => CONTATO.reduce((s, r) => s.replace(r, '[contato oculto]'), String(t == null ? '' : t));
  function perfilPublico(p) {
    p = Object.assign(PERFIL_VAZIO(), p || {}); const t = semContato, o = PERFIL_VAZIO();
    for (const k of ['nome_exibicao', 'titulo', 'cargo_atual', 'empresa_atual', 'cidade', 'uf', 'resumo']) o[k] = t(p[k]);
    for (const k of ['linkedin_url', 'github_url', 'site_url']) o[k] = p[k] || '';
    o.experiencias = p.experiencias.map(e => ({ empresa: t(e.empresa), cargo: t(e.cargo), inicio: e.inicio, fim: e.fim, atual: !!e.atual, local: t(e.local), descricao: t(e.descricao), tecnologias: (e.tecnologias || []).map(t) }));
    o.formacao = p.formacao.map(f => ({ instituicao: t(f.instituicao), curso: t(f.curso), inicio: f.inicio, fim: f.fim }));
    o.certificacoes = p.certificacoes.map(c => ({ nome: t(c.nome), emissor: t(c.emissor), obtida_em: c.obtida_em, valida_ate: c.valida_ate, codigo: '' }));
    o.idiomas = p.idiomas.map(i => ({ idioma: t(i.idioma), nivel: i.nivel })); o.competencias = p.competencias.map(t);
    return o;
  }
  const iniciais = nome => String(nome || '').trim().split(/\s+/).filter(Boolean).slice(0, 2).map(x => x[0]).join('').toUpperCase();

  // ---------------------------------------------------------------- ferramentas e experiências
  // Uma resposta global só (pergunta_id 'experiencia_ferramentas'): {"itens":{"terraform":"estudei"}}. O nível é sempre da pessoa.
  const NIVEIS_FERRAMENTA = [['nunca', 'Nunca usei'], ['estudei', 'Estudei'], ['pratica', 'Uso na prática'], ['dominio', 'Domino']];
  const NIVEL_OK = NIVEIS_FERRAMENTA.map(x => x[0]);
  const FERRAMENTAS = {
    'Infraestrutura': ['Windows Server', 'Linux', 'Active Directory', 'VMware', 'Hyper-V', 'Azure', 'AWS', 'Microsoft 365', 'Veeam', 'PowerShell', 'Zabbix'],
    'Cloud': ['Azure', 'AWS', 'Google Cloud', 'Terraform', 'Kubernetes', 'Docker', 'Ansible', 'Linux', 'PowerShell', 'Python'],
    'Segurança': ['Fortinet', 'Palo Alto', 'Splunk', 'Microsoft Defender', 'CrowdStrike', 'SIEM', 'ISO 27001', 'LGPD', 'Pentest', 'IAM'],
    'DevOps': ['Docker', 'Kubernetes', 'Terraform', 'Ansible', 'Jenkins', 'GitHub Actions', 'GitLab CI', 'Linux', 'Python', 'Grafana'],
    'Redes': ['Cisco', 'Fortinet', 'MikroTik', 'Juniper', 'Aruba', 'SD-WAN', 'VPN', 'BGP', 'Wi-Fi corporativo', 'Zabbix'],
    'Suporte': ['Windows', 'Microsoft 365', 'Active Directory', 'ServiceNow', 'Jira', 'GLPI', 'Acesso remoto', 'Hardware', 'Impressoras', 'ITIL'],
    'Gestão de TI': ['ITIL', 'COBIT', 'Scrum', 'Kanban', 'Jira', 'ServiceNow', 'Power BI', 'Orçamento', 'Gestão de equipe', 'Gestão de fornecedores'],
    'Desenvolvimento': ['JavaScript', 'TypeScript', 'React', 'Node.js', 'Java', 'C#', 'Python', 'PHP', 'SQL', 'Git'],
    'Dados': ['SQL', 'Python', 'Power BI', 'Excel', 'Tableau', 'Databricks', 'Spark', 'Airflow', 'BigQuery', 'Snowflake'],
    'Inteligência Artificial': ['Python', 'LLMs', 'Engenharia de prompt', 'PyTorch', 'TensorFlow', 'Scikit-learn', 'LangChain', 'MLOps', 'SQL'],
    'Avaliação de IA e Busca': ['Avaliação de respostas', 'Anotação de dados', 'Engenharia de prompt', 'Pesquisa na web', 'Inglês escrito'],
    'Recursos Humanos': ['Recrutamento e seleção', 'Folha de pagamento', 'Admissão e demissão', 'eSocial', 'Treinamento', 'Benefícios', 'Gupy', 'TOTVS Protheus', 'Excel'],
    'Administração': ['Excel', 'Word', 'SAP', 'TOTVS Protheus', 'Emissão de notas', 'Contas a pagar', 'Compras', 'Atendimento ao cliente', 'Arquivo e documentos'],
    'Finanças': ['Excel', 'SAP', 'TOTVS Protheus', 'Contas a pagar', 'Contas a receber', 'Conciliação bancária', 'Fluxo de caixa', 'Rotina fiscal', 'Power BI'],
    'Comercial': ['Prospecção', 'Negociação', 'Pós-venda', 'Vendas externas', 'Televendas', 'Atendimento em loja', 'Salesforce', 'HubSpot', 'Excel'],
    'Marketing': ['Redes sociais', 'Google Ads', 'Meta Ads', 'Google Analytics', 'SEO', 'Canva', 'Photoshop', 'RD Station', 'Redação'],
    'Logística': ['Controle de estoque', 'Inventário', 'Expedição', 'Recebimento', 'Roteirização', 'Empilhadeira', 'WMS', 'SAP', 'Excel'],
    'Engenharia': ['AutoCAD', 'Revit', 'SolidWorks', 'MS Project', 'Orçamento de obras', 'Leitura de projetos', 'Manutenção', 'NR-10', 'NR-35'],
    'Educação': ['Planejamento de aulas', 'Educação infantil', 'Ensino fundamental', 'Ensino médio', 'Educação especial', 'Google Sala de Aula', 'Moodle', 'Libras'],
    'Saúde': ['Prontuário eletrônico', 'Triagem', 'Curativos', 'Medicação', 'UTI', 'Pronto-socorro', 'Suporte básico de vida', 'Tasy', 'MV'],
    'Jurídico': ['PJe', 'e-SAJ', 'eproc', 'Projudi', 'Legal One', 'Astrea', 'Controle de prazos', 'Pesquisa de jurisprudência', 'Contratos', 'Excel'],
    'Atendimento e Varejo': ['Atendimento ao cliente', 'Caixa', 'Reposição de mercadorias', 'Prevenção de perdas', 'Telefonia de call center', 'CRM', 'WhatsApp Business', 'Vendas', 'Excel'],
    'Produção e Manutenção': ['Máquinas CNC', 'Paquímetro', 'Micrômetro', 'Troca de ferramentas', 'CLP', 'Comandos elétricos', 'Solda', 'Inversores de frequência', 'SAP PM'],
    'Construção Civil': ['Alvenaria', 'Reboco', 'Revestimentos', 'Pintura', 'Armação', 'Gesso', 'Elétrica', 'Hidráulica', 'Leitura de projetos'],
    'Alimentação': ['Manipulação de alimentos', 'Cozinha quente', 'Confeitaria', 'Panificação', 'Chapa', 'Cozinha industrial', 'Atendimento de salão', 'Caixa'],
    'Serviços Gerais e Portaria': ['Limpeza geral', 'Limpeza hospitalar', 'Controle de acesso', 'Monitoramento por câmeras', 'Registro de ocorrências', 'Jardinagem', 'Informática básica'],
    'Design e Criação': ['Photoshop', 'Illustrator', 'InDesign', 'Figma', 'Canva', 'Premiere', 'After Effects', 'Identidade visual', 'CorelDRAW'],
    'Outras': ['Atendimento ao cliente', 'Caixa', 'Vendas', 'Controle de estoque', 'Excel', 'Word', 'WhatsApp Business', 'Direção']
  };
  const APELIDOS = { 'microsoft azure': 'azure', 'amazon web services': 'aws', 'amazon aws': 'aws', 'google cloud platform': 'google cloud', 'gcp': 'google cloud', 'office 365': 'microsoft 365', 'pacote office': 'microsoft office', 'vmware vsphere': 'vmware', 'ms excel': 'excel', 'microsoft excel': 'excel', 'microsoft word': 'word', 'fortigate': 'fortinet', 'k8s': 'kubernetes' };
  const chaveFerramenta = t => { const k = sem(t).replace(/\s+/g, ' ').slice(0, 60).trim(); return Object.prototype.hasOwnProperty.call(APELIDOS, k) ? APELIDOS[k] : k; };
  const ROTULOS = new Map(); for (const l of Object.values(FERRAMENTAS)) for (const x of l) ROTULOS.set(chaveFerramenta(x), x);
  const rotuloFerramenta = (k, dado) => ROTULOS.get(k) || dado || (k ? k[0].toUpperCase() + k.slice(1) : '');
  function itensValidos(itens) {
    const out = {}; if (!itens || typeof itens !== 'object' || Array.isArray(itens)) return out;
    for (const [k, v] of Object.entries(itens)) { const c = chaveFerramenta(k); if (c && c !== '__proto__' && NIVEL_OK.includes(v) && Object.keys(out).length < 150) out[c] = v; }
    return out;
  }
  // Fichas para escolher: respondidas, depois as do currículo, depois as comuns da área. Nenhuma vem com nível marcado.
  function sugerirFerramentas(perfil, areas, itens) {
    perfil = perfil || {}; const cv = (perfil.competencias || []).concat((perfil.experiencias || []).flatMap(e => e.tecnologias || []));
    const lista = Object.keys(itensValidos(itens)).map(k => ({ chave: k, rotulo: rotuloFerramenta(k), cv: false }))
      .concat(cv.filter(x => typeof x === 'string' && x.length <= 40).slice(0, 16).map(x => ({ chave: chaveFerramenta(x), rotulo: rotuloFerramenta(chaveFerramenta(x), limpa(x, 60)), cv: true })))
      .concat([].concat(areas || []).flatMap(a => FERRAMENTAS[a] || []).map(x => ({ chave: chaveFerramenta(x), rotulo: x, cv: false })));
    return unicos(lista.filter(x => x.chave), x => x.chave);
  }

  // ---------------------------------------------------------------- palpites a partir do currículo (a pessoa confirma)
  const PISTAS_AREA = [['Segurança', /seguranca da informacao|ciberseguranca|cybersecurity|cyber|\bsoc\b|pentest/], ['DevOps', /devops|\bsre\b|confiabilidade/], ['Inteligência Artificial', /inteligencia artificial|machine learning|\bia\b|\bllm/], ['Dados', /\b(analista|engenheir[oa]|cientista|arquitet[oa]) de dados|business intelligence|\bbi\b|\bdba\b/], ['Desenvolvimento', /desenvolvedor|programador|software|front-?end|back-?end|full-?stack/], ['Cloud', /\bcloud\b|nuvem/], ['Redes', /\bredes\b(?! sociais)|telecom/], ['Gestão de TI', /(gerente|coordenador[a]?|gestor[a]?|diretor[a]?) de (ti|tecnologia|sistemas)\b/], ['Infraestrutura', /infraestrutura|sysadmin|administrador de sistemas/], ['Suporte', /suporte|service desk|help ?desk|tecnic[oa] de informatica/],
    ['Saúde', /enferm|medic[oa]\b|farmac|fisioterap|nutricion|psicolog|odonto|dentista|cuidador|saude|radiolog/], ['Educação', /professor|pedagog|docente|educador|monitor[a]? escolar/], ['Recursos Humanos', /recursos humanos|\brh\b|recrutador|departamento pessoal/], ['Finanças', /financ|contab|contador|fiscal|tesour|credito|cobranca/], ['Marketing', /marketing|publicid|social media|redes sociais|designer/], ['Comercial', /comercial|vendas|vendedor|consultor[a]? de negocios|representante/], ['Logística', /logistic|estoque|almoxarif|motorista|expedicao|conferente|empilhadeira/], ['Engenharia', /engenheir|obras|edificacoes|eletric|mecanic|manutencao/], ['Administração', /administrativ|recepcion|secretari|\badministra/]];
  const PISTAS_NIVEL = [['Gerência', /\b(gerente|diretor[a]?|head)\b/], ['Coordenação', /\bcoordenador/], ['Supervisão', /\b(supervisor|encarregad)/], ['Arquitetura', /\barquitet[oa] (de|cloud)\b/], ['Especialista', /\bespecialista/], ['Sênior', /\b(senior|sr)\b/], ['Pleno', /\b(pleno|pl)\b/], ['Júnior', /\b(junior|jr|trainee|estagi|auxiliar|assistente)/]];
  function palpite(perfil) {
    const t = sem([perfil && perfil.cargo_atual, perfil && perfil.titulo].filter(Boolean).join(' | '));
    if (!t) return {};
    const area = (PISTAS_AREA.find(([, x]) => x.test(t)) || [])[0], nivel = (PISTAS_NIVEL.find(([, x]) => x.test(t)) || [])[0];
    return { area, nivel: nivel === 'Arquitetura' && !EH_TI(area) ? undefined : nivel };
  }

  // ---------------------------------------------------------------- configuração inicial (onboarding)
  const PASSOS = ['comecar', 'importar', 'quem', 'setor', 'area', 'senioridade', 'ferramentas', 'cargos', 'outros_niveis', 'modalidade', 'cidade', 'regime', 'pretensao', 'portais', 'automacao', 'pronto'];
  const ETAPAS = [['Você', ['comecar', 'importar', 'quem', 'setor', 'area', 'senioridade', 'ferramentas']], ['Sua busca', ['cargos', 'outros_niveis', 'modalidade', 'cidade']], ['Condições', ['regime', 'pretensao']], ['Automação', ['portais', 'automacao']]];
  const niveisPara = setor => setor === 'Tecnologia' || !setor ? NIVEIS.slice() : NIVEIS.filter(n => n !== 'Arquitetura');
  // Níveis vizinhos que fazem sentido aceitar por estratégia. Vazio = a pergunta não aparece.
  const VIZINHOS = { 'Júnior': [], 'Pleno': ['Júnior', 'Sênior'], 'Sênior': ['Pleno', 'Especialista'], 'Especialista': ['Sênior', 'Arquitetura'], 'Arquitetura': ['Especialista', 'Sênior'], 'Supervisão': ['Sênior', 'Coordenação'], 'Coordenação': ['Supervisão', 'Sênior', 'Gerência'], 'Gerência': ['Coordenação'] };
  const outrosNiveis = (s, setor) => (VIZINHOS[s] || []).filter(n => niveisPara(setor).includes(n));
  const soRemoto = m => Array.isArray(m) && m.length === 1 && m[0] === 'Remoto';
  // Lista de passos para as respostas dadas até agora (recalculada a cada resposta).
  function passos(r, op) {
    r = r || {}; op = op || {};
    return PASSOS.filter(p => {
      if (p === 'importar') return r.comecar === 'curriculo' || r.comecar === 'linkedin';
      if (p === 'area') return r.setor === 'Tecnologia';
      if (p === 'cargos') return !!r.setor && r.setor !== 'Tecnologia';   // fora de TI, o cargo é o que guia a busca
      if (p === 'outros_niveis') return !r.senioridade || outrosNiveis(r.senioridade, r.setor).length > 0;
      if (p === 'cidade') return !soRemoto(r.modalidades);
      if (p === 'portais') return !op.semPortais;
      if (p === 'automacao') return !op.piloto;
      return true;
    });
  }
  function proximo(r, atual, op) { const l = passos(r, op), i = l.indexOf(atual); return i < 0 ? l[0] : l[Math.min(i + 1, l.length - 1)]; }
  function anterior(r, atual, op) { const l = passos(r, op), i = l.indexOf(atual); return i <= 0 ? null : l[i - 1]; }
  function progresso(r, atual, op) { const l = passos(r, op), i = Math.max(0, l.indexOf(atual)); return { atual: i + 1, total: l.length, fracao: l.length > 1 ? i / (l.length - 1) : 1, restantes: l.length - 1 - i }; }
  // Barra em quatro etapas: o total de perguntas pode mudar com as respostas sem a barra "andar para trás".
  function etapas(r, atual, op) {
    const l = passos(r, op), i = l.indexOf(atual);
    return ETAPAS.map(([nome, ps]) => { const meus = l.filter(p => ps.includes(p)); if (!meus.length) return null; const feitos = meus.filter(p => l.indexOf(p) < i).length; return { nome, fracao: atual === 'pronto' ? 1 : feitos / meus.length, atual: ps.includes(atual) }; }).filter(Boolean);
  }
  // Retomar: o passo salvo se ainda existir nesse caminho; senão, o começo.
  // Currículo importado e não confirmado não é guardado: nesse caso volta para a importação.
  function retomar(r, passo, op) { const l = passos(r, op); if (passo === 'quem' && l.includes('importar') && !(r && r._confirmado)) return 'importar'; return l.includes(passo) ? passo : l[0]; }
  const OBRIGATORIO = { setor: r => SETORES.includes(r.setor), area: r => AREAS.includes(r.area), senioridade: r => NIVEIS.includes(r.senioridade), modalidade: r => Array.isArray(r.modalidades) && r.modalidades.length > 0, regime: r => ['CLT', 'PJ', 'ambos'].includes(r.regime), quem: (r, p) => !!limpa(p && p.nome_exibicao, 160) };
  const podePular = passo => !OBRIGATORIO[passo] && passo !== 'pronto';
  function validarPasso(passo, r, perfil) {
    const f = OBRIGATORIO[passo]; if (f && !f(r || {}, perfil)) return ({ setor: 'Escolha a sua área.', area: 'Escolha a sua especialidade.', senioridade: 'Escolha o seu nível hoje.', modalidade: 'Escolha pelo menos um jeito de trabalhar.', regime: 'Escolha o tipo de contratação.', quem: 'Diga como quer ser chamado.' })[passo];
    if (passo === 'pretensao' && r.pretensao && r.pretensao.modo === 'faixa') {
      for (const reg of regimesDe(r)) { const v = r.pretensao[reg.toLowerCase()] || []; if (!(v[0] > 0) || !(v[1] > 0)) return 'Preencha a faixa ' + reg + '.'; if (v[0] > v[1]) return 'Na faixa ' + reg + ', o mínimo precisa ser menor que o máximo.'; }
    }
    return '';
  }
  const regimesDe = r => r.regime === 'ambos' ? ['CLT', 'PJ'] : r.regime === 'PJ' ? ['PJ'] : r.regime === 'CLT' ? ['CLT'] : [];
  // Ponto de partida editável (R$/mês), igual à tabela oficial do Talent (docs/PRETENSAO-SALARIAL.md): piso e teto por cargo e nível.
  // Só existe referência para Tecnologia; nas outras áreas a tela pede o valor, sem chutar.
  const FAIXAS = { 'Júnior': [4500, 7000], 'Pleno': [7000, 10500], 'Sênior': [10000, 14500], 'Especialista': [13000, 19000], 'Arquitetura': [15000, 22000], 'Supervisão': [7000, 11000], 'Coordenação': [15000, 22000], 'Gerência': [18000, 27000] };
  const FAIXAS_AREA = { 'Suporte': { 'Júnior': [3000, 4500], 'Pleno': [4000, 6500], 'Sênior': [7000, 10500] }, 'Segurança': { 'Gerência': [22000, 32000] } };
  function sugerirPretensao(area, nivel) {
    if (!EH_TI(area)) return null;
    const clt = ((FAIXAS_AREA[area] || {})[nivel] || FAIXAS[nivel] || FAIXAS['Pleno']).slice();
    return { clt, pj: clt.map(v => Math.round(v * 1.4 / 1000) * 1000) };
  }
  // Respostas iniciais a partir da última configuração de busca salva (para "Refazer configuração inicial").
  function respostasDeRevisao(rev, perfil) {
    const r = {}; if (!rev && !perfil) return r;
    rev = rev || {}; perfil = perfil || {};
    r.area = AREAS.includes(perfil.area_principal) ? perfil.area_principal : (rev.areas || []).find(a => AREAS.includes(a));
    if (r.area) r.setor = setorDe(r.area);
    if ((rev.termos_personalizados || []).length) r.cargos = rev.termos_personalizados.slice();
    r.areas = (rev.areas || []).filter(a => AREAS.includes(a));
    r.senioridade = NIVEIS.includes(perfil.senioridade) ? perfil.senioridade : undefined;
    if (r.senioridade) r.outros_niveis = (rev.niveis || []).filter(n => n !== r.senioridade && NIVEIS.includes(n));
    if ((rev.modalidades || []).length) r.modalidades = rev.modalidades.filter(m => MODALIDADES.includes(m));
    const reg = rev.regimes || []; if (reg.length) r.regime = reg.includes('CLT') && reg.includes('PJ') ? 'ambos' : reg.includes('PJ') ? 'PJ' : 'CLT';
    if (rev.origem_distancia) r.cidade = { label: rev.origem_distancia, lat: rev.origem_lat, lon: rev.origem_lon, id: rev.origem_geo_id || null };
    if (rev.raio_km) r.raio = rev.raio_km;
    if (rev.salario_modo === 'faixa' || rev.salario_modo === 'fixa') r.pretensao = { modo: 'faixa', clt: [rev.clt_min, rev.clt_max || rev.clt_min], pj: [rev.pj_min, rev.pj_max || rev.pj_min] };
    else if (rev.salario_modo) r.pretensao = { modo: 'inteligente' };
    if (Array.isArray(rev.portais)) r.portais = rev.portais.slice();
    if (typeof rev.candidaturas_automaticas === 'boolean') r.automacao = rev.candidaturas_automaticas ? 'sim' : 'aprovar';
    for (const k of Object.keys(r)) if (r[k] === undefined) delete r[k];
    return r;
  }
  // Monta a nova configuração de busca (mesmo formato que profile.js grava em talent_perfil_revisoes).
  function montarRevisao(ant, r, perfil, op) {
    ant = ant || {}; r = r || {}; op = op || {};
    const idt = identidadeTexto(perfil);
    const principal = r.setor && r.setor !== 'Tecnologia' ? r.setor : r.area;
    const areas = unicos([principal].concat(r.areas || []).filter(a => AREAS.includes(a)));
    const niveis = unicos([r.senioridade].concat(r.outros_niveis || []).filter(n => NIVEIS.includes(n)));
    const modalidades = MODALIDADES.filter(m => (r.modalidades || []).includes(m));
    const regimes = regimesDe(r).length ? regimesDe(r) : (ant.regimes || []);
    const remoto = soRemoto(modalidades), cid = !remoto && r.cidade && limpa(r.cidade.label, 160);
    const geo = cid && Number.isFinite(r.cidade.lat) && Number.isFinite(r.cidade.lon) && r.cidade.id ? r.cidade : null;
    let escopo = remoto ? 'brasil' : cid ? (/rio de janeiro|niter[oó]i|s[aã]o gon[cç]alo|duque de caxias|nova igua[cç]u/i.test(cid) ? 'rj_metropolitano' : 'personalizado') : (ant.escopo || 'brasil');
    let localidades = escopo === 'personalizado' ? (cid || ant.localidades || '') : (ant.localidades || '');
    if (escopo === 'personalizado' && !String(localidades).trim()) escopo = 'brasil';
    const pay = {
      nome: idt.nome || limpa(ant.nome, 160), resumo: idt.resumo || ant.resumo || '', formacao: idt.formacao || ant.formacao || '', certificacoes: idt.certificacoes || ant.certificacoes || '', competencias: idt.competencias || ant.competencias || '',
      areas, niveis, regimes, modalidades, escopo, localidades: String(localidades).slice(0, 1000),
      jornada: ant.jornada || '', prioridades: ant.prioridades || '', exclusoes: ant.exclusoes || '',
      salario_modo: 'inteligente', clt_min: null, clt_max: null, pj_min: null, pj_max: null,
      cv_principal: ant.cv_principal || '', cv_ia: ant.cv_ia || '', resposta_empresa: ant.resposta_empresa || 'perguntar', resposta_indicacao: ant.resposta_indicacao || 'perguntar',
      mba_concluido: typeof ant.mba_concluido === 'boolean' ? ant.mba_concluido : null,
      candidaturas_automaticas: !op.piloto && r.automacao === 'sim',
      origem_distancia: cid || '', raio_km: geo && r.raio >= 5 && r.raio <= 200 ? Math.round(r.raio / 5) * 5 : null,
      origem_lat: geo ? geo.lat : null, origem_lon: geo ? geo.lon : null, origem_geo_fonte: geo ? 'photon_osm' : null, origem_geo_id: geo ? String(geo.id).slice(0, 100) : null
    };
    if (r.pretensao && r.pretensao.modo === 'faixa' && !validarPasso('pretensao', r)) {
      pay.salario_modo = 'faixa';
      for (const reg of regimes) { const v = r.pretensao[reg.toLowerCase()]; if (v && (reg === 'CLT' || reg === 'PJ')) { pay[reg.toLowerCase() + '_min'] = Number(v[0]); pay[reg.toLowerCase() + '_max'] = Number(v[1]); } }
      if (regimes.some(g => (g === 'CLT' || g === 'PJ') && pay[g.toLowerCase() + '_min'] == null)) { pay.salario_modo = 'inteligente'; pay.clt_min = pay.clt_max = pay.pj_min = pay.pj_max = null; }
    }
    if (op.comPortais) { pay.portais = Array.isArray(r.portais) && r.portais.length ? r.portais.slice() : null; pay.termos_personalizados = Array.isArray(r.cargos) ? unicos(r.cargos.map(c => limpa(c, 60)).filter(Boolean)).slice(0, 30) : Array.isArray(ant.termos_personalizados) ? ant.termos_personalizados : []; }
    return pay;
  }
  function faltasRevisao(p) {
    const f = [];
    if (!p.nome) f.push('nome'); if (!p.areas.length) f.push('área'); if (!p.niveis.length) f.push('nível'); if (!p.modalidades.length) f.push('modalidade'); if (!p.regimes.length) f.push('contratação');
    return f;
  }

  return Object.freeze({
    NIVEIS, AREAS, AREAS_TI, SETORES, NIVEIS_FERRAMENTA, FERRAMENTAS, MODALIDADES, NIVEIS_IDIOMA, UFS, PASSOS,
    sem, secaoDe, dataDe, periodoDe, localDe, analisarCurriculo, resumoAchado,
    PERFIL_VAZIO, mesclar, situacaoCert, dataCurta, periodoTexto, duracao, emParalelo, tempoTotal, identidadeTexto, perfilParaGravar, perfilPublico, semContato, iniciais,
    setorDe, palpite, niveisPara, chaveFerramenta, rotuloFerramenta, itensValidos, sugerirFerramentas, etapas,
    outrosNiveis, soRemoto, passos, proximo, anterior, progresso, retomar, podePular, validarPasso, regimesDe, sugerirPretensao, respostasDeRevisao, montarRevisao, faltasRevisao
  });
});
