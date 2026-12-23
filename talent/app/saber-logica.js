/* DASSH Talent — "O que o robô sabe de você", parte pura (sem tela e sem rede).
   Fato = { assunto, valor, ... } em talent_fatos_listar(). Os assuntos são os mesmos do robô (executor/assuntos.json): não invente chave aqui.
   Testes: node talent/testes/saber-logica.test.js */
(function (raiz, fabrica) {
  const api = fabrica();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else raiz.TalentSaberLogica = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const chapado = t => String(t ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const NIVEIS = Object.freeze([['nunca', 'Nunca'], ['estudei', 'Só estudei'], ['pratica', 'Usei no trabalho'], ['dominio', 'Domino']]);
  const CERT = Object.freeze([['sim', 'Sim, válida'], ['vencida', 'Já tive, venceu'], ['nao', 'Não']]);
  const SN = Object.freeze([['Sim', 'Sim'], ['Não', 'Não']]);
  const G_CERT = 'Certificações', G_VOCE = 'Sobre você', G_AUT = 'Autorizações';
  // <catalogo>
  const GRUPOS = [
    ["Nuvem e DevOps", [["aws", "AWS", "aws|amazon web services( aws)?"], ["azure", "Azure", "(microsoft )?azure(?! (devops|ad|active directory|sentinel))"], ["gcp", "Google Cloud (GCP)", "google cloud( platform)?( gcp)?|gcp"], ["oci", "Oracle Cloud (OCI)", "oracle cloud( infrastructure)?( oci)?|oci"], ["nuvem", "Nuvem", "nuvem( publica)?|cloud"], ["aws servicos", "Serviços AWS", "servicos (da )?aws"], ["terraform", "Terraform"], ["ansible", "Ansible"], ["opentofu", "OpenTofu"], ["infraestrutura como codigo", "Infraestrutura como código (IaC)", "infraestrutura como codigo( iac)?|infrastructure as code( iac)?|iac"], ["docker", "Docker"], ["kubernetes", "Kubernetes", "kubernetes|k8s|eks|aks"], ["openshift", "OpenShift"], ["git", "Git"], ["github actions", "GitHub Actions"], ["gitlab", "GitLab", "gitlab( ci)?"], ["jenkins", "Jenkins"], ["azure devops", "Azure DevOps"], ["ci cd", "Pipelines CI/CD", "(pipelines? )?ci cd"], ["devops", "DevOps"], ["sre", "Práticas de SRE", "(praticas de )?sre"]]],
    ["Segurança", [["siem", "SIEM"], ["edr", "EDR/XDR", "edr xdr|edr|xdr"], ["soar", "SOAR"], ["ids ips", "IDS/IPS", "ids ips|ids|ips"], ["splunk", "Splunk"], ["sentinel", "Microsoft Sentinel", "((microsoft|azure) )?sentinel"], ["qradar", "QRadar", "(ibm )?qradar"], ["wazuh", "Wazuh"], ["crowdstrike", "CrowdStrike", "crowdstrike( falcon)?"], ["trend vision one", "Trend Vision One", "trend (ai |micro )?vision one"], ["threat hunting", "Threat hunting"], ["cti", "Inteligência de ameaças (CTI)", "(threat intelligence|inteligencia de ameacas)( cti)?|cti"], ["mitre attack", "MITRE ATT&CK", "mitre( att ck| attack)?"], ["regras de deteccao", "Regras de detecção", "regras de deteccao( de seguranca| em um siem)?"], ["pentest", "Pentest", "pentests?|testes? de (invasao|intrusao)"], ["sast", "SAST"], ["dast", "DAST"], ["sca", "SCA"], ["secret scanning", "Secret Scanning", "secret scan(ning)?"], ["owasp samm", "OWASP SAMM", "owasp samm|samm"], ["owasp top 10", "OWASP Top 10", "owasp( top 10)?( api top 10)?"], ["gestao de vulnerabilidades", "Gestão de vulnerabilidades", "(gestao|analise) de vulnerabilidades"], ["scanners de vulnerabilidade", "Scanners de vulnerabilidade", "scanners?( de vulnerabilidades?)?"], ["controles de seguranca", "Testes de controles de segurança", "testes de desenho( e efetividade)?( de controles)?( de seguranca)?"], ["zero trust", "Zero Trust / ZTNA", "zero trust( ztna)?|ztna"], ["defender for endpoint", "Defender for Endpoint", "(microsoft )?defender for endpoint"], ["defender for office 365", "Defender for Office 365", "(microsoft )?defender for office 365( planos 1 2)?"], ["exchange online protection", "Exchange Online Protection", "exchange online protection( eop)?|eop"], ["dlp", "DLP", "dlp( do microsoft 365)?"], ["spf dkim dmarc", "SPF, DKIM e DMARC", "(protocolos )?spf dkim (e )?dmarc"], ["sailpoint", "SailPoint", "sailpoint( identity security cloud)?( isc( identitynow)?)?( ou identityiq)?"], ["oauth", "OAuth 2.0", "oauth( 2 0)?"], ["oidc", "OIDC", "oidc|openid connect"], ["saml", "SAML 2.0", "saml( 2 0)?"], ["jwt", "JWT"]]],
    ["Normas e privacidade", [["iso 27001", "ISO 27001", "(norma )?iso( iec)? 27001( sgsi( controles auditorias)?)?"], ["iso 42001", "ISO 42001", "iso( iec)? 42001"], ["nist csf", "NIST CSF", "nist( csf)?"], ["cis controls", "CIS Controls"], ["lgpd", "LGPD"], ["privacidade de dados", "Privacidade e proteção de dados", "(processos de )?privacidade( e protecao de dados)?|mapeamento de dados pessoais|atendimento a titulares|protecao de dados"], ["pci dss", "PCI DSS", "pci( dss)?"], ["sox", "Controles SOX", "(controles )?sox"], ["cis e cobit", "COBIT", "cobit"], ["gestao de riscos", "Gestão de riscos", "gestao de riscos(?! de terceiros)|iso (31000|27005)|nist sp 800 30"], ["grc", "GRC (governança, riscos e conformidade)", "grc|governanca riscos e (compliance|conformidade)( grc)?"], ["auditoria", "Auditoria de TI ou segurança", "auditorias?( (internas?|externas?|ou|e|regulatorias?))*"], ["avaliacao de fornecedores", "Avaliação de fornecedores", "avaliacao de fornecedores|gestao de riscos de terceiros( tprm)?|tprm"]]],
    ["Redes e firewall", [["redes", "Redes", "redes( corporativas)?|switching|routing|roteamento"], ["firewall", "Firewall", "firewalls?"], ["fortinet", "Fortinet", "fortinet( fortigate( fortiswitch)?( fortiap)?)?|fortigate"], ["palo alto", "Palo Alto"], ["f5 big ip", "F5 BIG-IP", "f5( big ?ip)?|big ip"], ["sd wan", "SD-WAN"], ["cisco", "Cisco", "cisco(?! (jabber|ucs))"], ["cisco nexus", "Cisco Nexus", "cisco nexus|nexus"], ["cisco jabber", "Cisco Jabber"], ["ubiquiti unifi", "Ubiquiti UniFi", "ubiquiti( unifi)?|unifi"], ["vpn", "VPN", "vpn( ipsec)?( ssl)?"], ["dns dhcp", "DNS e DHCP", "dns( e)? dhcp|dns|dhcp"], ["backbone ip", "Redes de operadora (backbone IP)", "backbone ip( multivendor)?( (de|em) operadora)?"], ["cftv", "CFTV", "(configuracao de )?(equipamentos? de )?cftv"]]],
    ["Servidores, storage e backup", [["windows server", "Windows Server"], ["linux", "Linux", "linux( unix)?|unix( linux)?"], ["vmware", "VMware", "vmware( vsphere)?"], ["hyper v", "Hyper-V"], ["virtualizacao", "Virtualização"], ["storage", "Storage", "storages?"], ["backup", "Backup"], ["data center", "Data center", "data ?center"], ["veeam", "Veeam", "veeam( backup( replication)?)?"], ["acronis", "Acronis"], ["cisco ucs", "Cisco UCS / CIMC", "cisco ucs( cimc)?|cimc"], ["hpe synergy", "HPE C7000 / Synergy", "(hpe )?(c7000|synergy)"], ["hpe ilo", "HPE iLO", "(hpe )?ilo"], ["virtual connect", "HPE Virtual Connect"], ["dell poweredge", "Dell PowerEdge / iDRAC", "(dell )?(poweredge|idrac)"], ["dell isilon", "Dell Isilon / PowerScale", "(dell )?(emc )?(isilon|powerscale)"], ["huawei oceanstor", "Huawei OceanStor / Dorado", "(huawei )?(oceanstor|dorado)"], ["ibm flashsystem", "IBM DS8000 / FlashSystem", "(ibm )?(ds8000|flashsystem)"], ["jboss", "JBoss", "(servidores de aplicacao )?jboss"], ["iis", "IIS"], ["infraestrutura de ti", "Infraestrutura de TI"]]],
    ["Microsoft e estação de trabalho", [["microsoft 365", "Microsoft 365", "(microsoft|office) 365"], ["microsoft office", "Pacote Office", "pacote office( word excel e power ?point)?|microsoft office"], ["excel", "Excel", "(microsoft |ms )?excel"], ["power bi", "Power BI", "(microsoft )?power bi"], ["visio", "Microsoft Visio", "(microsoft )?visio"], ["windows", "Windows", "windows(?! (server|10|11))"], ["macos", "macOS", "mac ?os"], ["active directory", "Active Directory"], ["entra id", "Entra ID", "(microsoft )?entra id|azure (ad|active directory)"], ["intune", "Intune", "(microsoft )?intune"], ["gpo", "GPO", "gpo|group policy"], ["sccm", "SCCM"], ["wsus", "WSUS"], ["exchange", "Exchange", "exchange(?! online)"], ["exchange online", "Exchange Online", "exchange online(?! protection)"], ["google workspace", "Google Workspace", "google workspace|g suite"], ["suporte presencial", "Suporte presencial a usuários", "suporte presencial( aos? usuarios?)?"]]],
    ["Monitoramento", [["zabbix", "Zabbix"], ["grafana", "Grafana"], ["prometheus", "Prometheus"], ["datadog", "Datadog"], ["sentry", "Sentry"], ["dynatrace", "Dynatrace"], ["elastic", "Elastic", "elastic( stack)?|elk"], ["loki", "Loki"], ["observabilidade", "Monitoramento e observabilidade", "(monitoramento e )?observabilidade( apm)?|apm"], ["noc", "NOC", "noc( monitoracao)?"], ["control m", "Control-M"]]],
    ["Programação e dados", [["python", "Python"], ["powershell", "PowerShell"], ["shell script", "Shell Script", "shell ?script|bash"], ["sql", "SQL"], ["oracle database", "Oracle Database (RAC, RMAN)", "oracle rac( rman)?( tuning)?|oracle database|rman"], ["java", "Java"], ["javascript", "JavaScript", "javascript|typescript"], ["node", "Node.js", "node( js)?"], ["php", "PHP"], ["apis rest", "APIs REST", "apis? rest|rest apis?"]]],
    ["Gestão e sistemas", [["servicenow", "ServiceNow"], ["jira", "Jira"], ["glpi", "GLPI"], ["itsm", "ITSM"], ["gestao de ativos", "Gestão de ativos de TI", "gestao de ativos( de ti)?"], ["gestao de projetos", "Gestão de projetos", "(gestao|gerenciamento) de projetos( de ti)?(?! de (software|infraestrutura))"], ["projetos de software", "Gestão de projetos de software", "(gestao|gerenciamento) de projetos de software"], ["projetos de infraestrutura", "Gestão de projetos de infraestrutura"], ["ms project", "MS Project", "(ms|microsoft) project"], ["scrum", "Scrum"], ["kanban", "Kanban"], ["pmbok", "PMBOK"], ["sap", "SAP"], ["protheus", "Protheus"], ["oracle fusion", "Oracle Fusion Cloud", "oracle fusion( cloud)?"], ["genesys", "Genesys Cloud", "genesys( cloud)?"], ["urbancode", "IBM UrbanCode / DevOps Deploy", "(ibm )?urbancode( deploy)?( ibm devops deploy)?"], ["ia no atendimento", "Inteligência artificial no trabalho", "(uso de )?inteligencia artificial como suporte de atendimento|uso de inteligencia artificial"], ["treinamentos", "Materiais educativos e treinamentos", "(elaboracao de )?materiais educativos( e conducao de treinamentos)?|conducao de treinamentos|treinamentos"], ["escritorio juridico", "Escritórios jurídicos", "escritorios? (juridicos?|de advocacia)"]]],
    ["Outras experiências", [["pecuaria", "Pecuária", "confinamentos ou rotinas de fazendas de pecuaria de corte|pecuaria"], ["maqueiro", "Maqueiro"], ["cdc", "Código de Defesa do Consumidor", "codigo de defesa do consumidor( cdc)?|cdc"], ["rgc anatel", "RGC da Anatel", "regulamento geral de direitos do consumidor( da anatel)?( rgc)?|rgc"]]]
  ];
  const CERTS = [["itil 4", "ITIL 4 Foundation", "itil( (v ?)?4)?( foundation)?"], ["security plus", "CompTIA Security+", "(comptia )?security(?= |$)(?! (cloud|identity|operations))"], ["ccna", "CCNA", "ccna|cisco certified network associate"], ["hcna", "HCNA", "hcna|hcia"], ["cissp", "CISSP", "cissp"], ["cism", "CISM", "cism"], ["az 800", "AZ-800", "az 800"], ["az 104", "AZ-104", "az 104"], ["az 305", "Azure Solutions Architect Expert", "az 305|azure solutions architect"], ["aws sysops", "AWS SysOps", "aws sysops( administrator)?( associate)?|soa c0\\d"], ["aws saa", "AWS Solutions Architect Associate", "aws (certified )?solutions architect( associate)?|saa c0\\d"], ["google ace", "Google Associate Cloud Engineer", "google associate cloud engineer"], ["oracle cloud operations", "Oracle Cloud Operations", "oracle cloud operations( associate)?"], ["windows", "Microsoft Windows 10 ou superior", "(microsoft )?windows 1[01]"], ["fortinet nse", "Fortinet NSE", "\\bnse( \\d)?"], ["lpic", "LPIC", "lpic( \\d)?"], ["rhcsa", "RHCSA", "rhcsa"]];
  // </catalogo>
  // Perguntas gerais que as empresas repetem: [assunto, pergunta, quando uma pergunta aberta pede isto, grupo]
  const GERAIS = [
    ['societaria', 'Você é sócio de alguma empresa?', 'participacao societaria|vinculo societario|relacao (comercial )?societaria|soci[oa] de', G_VOCE],
    ['politica', 'Você ou alguém próximo tem cargo público ou ligação política?', 'politicamente exposta|exposicao politica|cargo publico|agente publico', G_VOCE],
    ['parentes_setor', 'Tem parente em empresa parceira ou concorrente de quem você se candidata?', 'parentes?.*(setor|concorrente|parceir|fornecedor)', G_VOCE],
    ['conflito', 'Tem alguma relação comercial que gere conflito com uma empresa?', 'conflitos? de interesses?|relacao comercial', G_VOCE],
    ['presencial_fora', 'Aceita trabalho presencial fora da sua região?', '', G_VOCE],
    ['turnos', 'Aceita escala de turnos, noite ou fim de semana?', 'escala de turnos?|turnos?|plantao|plantoes|sobreaviso', G_VOCE],
    ['escala_12x36', 'Aceita escala 12x36?', '12 ?x ?36', G_VOCE],
    ['embarcado', 'Aceita trabalho embarcado?', 'embarcad[oa]|offshore', G_VOCE],
    ['curso_tecnico_manutencao', 'Tem curso técnico em manutenção de computadores?', 'curso tecnico.*manutencao', G_VOCE],
    ['autoriza_documentos', 'O robô pode informar CPF e RG quando o formulário exigir?', '', G_AUT],
    ['consentimento:ia_geral', 'Autoriza o uso de inteligência artificial na avaliação da sua candidatura?', '', G_AUT],
    ['consentimento:compartilhar', 'Autoriza compartilhar seus dados com quem ajuda a empresa no processo seletivo?', '', G_AUT],
    ['consentimento:termos_plataforma', 'Aceita os termos de uso do site de vagas?', '', G_AUT],
    ['consentimento:antecedentes_geral', 'Autoriza pesquisa de antecedentes?', '', G_AUT]
  ];
  const ferr = new Map(), cert = new Map(), geral = new Map(GERAIS.map(g => [g[0], g]));
  const rx = r => new RegExp('(^| )(?:' + r + ')(?= |$)', 'g');
  for (const [g, l] of GRUPOS) for (const [k, rotulo, re] of l) ferr.set(k, { rotulo, grupo: g, re: rx(re || k) });
  for (const [k, rotulo, re] of CERTS) cert.set(k, { rotulo, re: rx(re) });
  const ORDEM = [...GRUPOS.map(g => g[0]).slice(0, -1), G_CERT, G_VOCE, G_AUT, 'Outras experiências'];

  // O que uma pergunta aberta pede, lido só pelo texto dela. Vale o nome mais comprido ("Azure DevOps" não conta como "Azure").
  function pedidos(texto) {
    const t = chapado(texto), out = [];
    if (/certifica|\bitil\b/.test(t)) for (const [k, c] of cert) { c.re.lastIndex = 0; if (c.re.test(t)) out.push('certificacao:' + k); }
    else {
      const achados = [];
      for (const [k, f] of ferr) for (const m of t.matchAll(f.re)) { const i = m.index + m[1].length; achados.push([i, m.index + m[0].length, k]); }
      achados.sort((a, b) => (b[1] - b[0]) - (a[1] - a[0])); const tomados = [];
      for (const [i, f, k] of achados) if (!tomados.some(x => i < x[1] && f > x[0])) { tomados.push([i, f]); out.push('ferramenta:' + k); }
    }
    for (const [k, , re] of GERAIS) if (re && new RegExp('\\b(?:' + re + ')').test(t) && !(k === 'turnos' && /12 ?x ?36/.test(t))) out.push(k);
    return [...new Set(out)];
  }
  const tipoDe = a => a.startsWith('ferramenta:') ? 'nivel' : a.startsWith('certificacao:') ? 'cert' : geral.has(a) ? 'escolha' : '';
  const maiuscula = t => t ? t[0].toUpperCase() + t.slice(1) : t;
  // Um item do questionário. op: o que o banco mandou ({rotulo, opcoes}).
  function item(assunto, abertas, op) {
    const k = assunto.slice(assunto.indexOf(':') + 1), f = tipoDe(assunto) === 'nivel' && ferr.get(k), c = tipoDe(assunto) === 'cert' && cert.get(k), g = geral.get(assunto);
    const doBanco = (op && Array.isArray(op.opcoes) ? op.opcoes : []).map(String);
    return { assunto, abertas: abertas || 0, tipo: tipoDe(assunto) || (doBanco.length ? 'escolha' : 'texto'),
      rotulo: f ? f.rotulo : c ? c.rotulo : g ? g[1] : NOMES[assunto] || maiuscula(String((op && op.rotulo) || k)),
      grupo: f ? f.grupo : c || assunto.startsWith('certificacao:') ? G_CERT : g ? g[3] : assunto.startsWith('ferramenta:') ? 'Outras experiências' : assunto.startsWith('consentimento:') ? G_AUT : G_VOCE,
      opcoes: doBanco.length ? doBanco.map(o => [o, o]) : SN.slice() };
  }
  const vale = f => f && typeof f === 'object' && typeof f.assunto === 'string' && f.valor != null && f.valor !== '';

  /* Questionário. e: { fatos: [fato], faltando: [linha de talent_fatos_faltando], perguntas: [pergunta aberta] }
     Pergunta que já tem plano do robô é contada pelo banco; a que ainda não tem, pelo texto. Saída: grupos com `itens` (pedidos agora primeiro). */
  function questionario(e) {
    const sabe = new Set((e.fatos || []).filter(vale).map(f => f.assunto)), n = new Map(), op = new Map();
    const soma = (a, q) => { if (!sabe.has(a)) n.set(a, (n.get(a) || 0) + q); };
    for (const l of e.faltando || []) if (l && l.assunto) { soma(l.assunto, Number(l.abertas) || 1); op.set(l.assunto, l); }
    for (const q of e.perguntas || []) if (q && !(q.contexto && q.contexto.plano)) for (const a of pedidos((q.contexto && q.contexto.texto_original) || q.texto)) soma(a, 1);
    const itens = [...n].map(([a, q]) => item(a, q, op.get(a)));
    const resto = [...[...ferr].filter(x => x[1].grupo !== 'Outras experiências').map(x => 'ferramenta:' + x[0]), ...[...cert.keys()].map(k => 'certificacao:' + k), ...geral.keys()].filter(a => !n.has(a) && !sabe.has(a)).map(a => item(a, 0));
    const grupos = new Map(); itens.sort((a, b) => b.abertas - a.abertas || a.rotulo.localeCompare(b.rotulo));
    for (const i of [...itens, ...resto]) { if (!grupos.has(i.grupo)) grupos.set(i.grupo, []); grupos.get(i.grupo).push(i); }
    const peso = l => l.reduce((s, i) => s + i.abertas, 0);
    return { pedidos: itens.length, grupos: [...grupos].map(([nome, l]) => ({ nome, itens: l, pedidos: l.filter(i => i.abertas).length }))
      .sort((a, b) => peso(b.itens) - peso(a.itens) || ORDEM.indexOf(a.nome) - ORDEM.indexOf(b.nome)) };
  }

  // ---------- fato <-> escolha na tela ----------
  const escolhaDe = f => !vale(f) ? '' : f.assunto.startsWith('certificacao:') ? (f.valor === 'Sim' ? 'sim' : f.vencida ? 'vencida' : 'nao') : String(f.valor);
  /* Fato que a tela grava. O detalhe antigo só fica quando continua verdadeiro: trocar "Usei" por "Domino" mantém o relato; trocar "Sim" por "Não" apaga a frase. */
  function fatoNovo(assunto, valor, antes) {
    if (valor == null) return { assunto, valor: null };
    if (tipoDe(assunto) === 'cert') return valor === 'vencida' ? { assunto, valor: 'Não', vencida: true } : { assunto, valor: valor === 'sim' ? 'Sim' : 'Não' };
    if (tipoDe(assunto) === 'nivel') {
      const usa = v => v === 'pratica' || v === 'dominio', base = vale(antes) && usa(antes.valor) && usa(valor) ? { ...antes } : {};
      delete base.origem; delete base.data; return { ...base, assunto, valor, ...(usa(valor) ? { trabalho: true } : {}) };
    }
    const base = vale(antes) ? { ...antes } : {}; for (const k of ['origem', 'data', 'curta', 'longa', 'tambem']) delete base[k];
    const numero = vale(antes) && typeof antes.valor === 'number' ? Number(String(valor).replace(/[^\d,]/g, '').replace(',', '.')) : NaN;
    return { ...base, assunto, valor: Number.isFinite(numero) && numero > 0 ? numero : String(valor).trim().slice(0, 1000) };
  }

  // ---------- o que já se sabe ----------
  const NOMES = { cnh_b: 'CNH categoria B', cnh_estrada_viagem: 'Dirige em estrada a trabalho', viagens: 'Aceita viajar a trabalho', escala_6x1: 'Aceita escala 6x1', pj: 'Aceita contrato PJ', inicio_imediato: 'Pode começar já', pcd: 'Pessoa com deficiência',
    acessibilidade: 'Precisa de recurso de acessibilidade', ensino_superior: 'Ensino superior completo', pos_graduacao: 'Pós-graduação completa', mba: 'MBA completo', ingles: 'Inglês', espanhol: 'Espanhol', presencial: 'Aceita presencial ou híbrido na sua região',
    ultimo_salario: 'Último salário', beneficios: 'Benefícios do último emprego', como_soube: 'Como soube da vaga', certificacoes: 'Lista de certificações', consultoria_cidade: 'Cidade da consultoria', referencias: 'Contatos de ex-gestores',
    'regra:empresa': 'Já trabalhou na empresa da vaga', 'regra:indicacao': 'Foi indicado por alguém', 'regra:parentes': 'Tem parente na empresa da vaga', 'regra:aluno': 'Foi aluno da instituição da vaga', 'texto:experiencia': 'Resumo da sua experiência',
    'consentimento:privacidade': 'Aceita a política de privacidade', 'consentimento:antecedentes': 'Autoriza pesquisa de antecedentes', 'consentimento:consulta_regulatoria': 'Autoriza consulta regulatória', 'consentimento:ia': 'Autoriza uso de inteligência artificial',
    'pessoal:genero': 'Gênero', 'pessoal:raca': 'Raça ou cor', 'pessoal:sexo': 'Sexo', 'pessoal:identidade': 'Identidade de gênero', 'pessoal:orientacao': 'Orientação sexual',
    'documento:cpf': 'CPF', 'documento:rg': 'RG', 'documento:cep': 'CEP', 'documento:endereco': 'Endereço', 'documento:nascimento': 'Data de nascimento', 'documento:rg_emissor': 'Órgão emissor do RG', 'documento:nome': 'Nome completo', 'documento:pai': 'Nome do pai', 'documento:mae': 'Nome da mãe', 'documento:naturalidade': 'Naturalidade' };
  const CAIXAS = { ferramenta: 'Ferramentas e experiências', certificacao: G_CERT, certificacoes: G_CERT, empresa: 'Empresas onde trabalhou ou não', consentimento: G_AUT, autoriza_documentos: G_AUT, documento: 'Documentos', pessoal: 'Dados pessoais' };
  const ORDEM_SABE = ['Ferramentas e experiências', G_CERT, 'Regras e disponibilidade', 'Empresas onde trabalhou ou não', G_AUT, 'Dados pessoais', 'Documentos'];
  const nomePor = t => t.split(' ').map(maiuscula).join(' ');
  function rotuloDe(a) {
    const k = a.slice(a.indexOf(':') + 1), t = tipoDe(a);
    if (NOMES[a]) return NOMES[a]; if (geral.has(a)) return geral.get(a)[1];
    if (t === 'nivel') return ferr.has(k) ? ferr.get(k).rotulo : maiuscula(k); if (t === 'cert') return cert.has(k) ? cert.get(k).rotulo : k.toUpperCase();
    if (a.startsWith('empresa:')) return 'Trabalhou em ' + nomePor(k); if (a.startsWith('presencial:')) return 'Presencial em ' + nomePor(k);
    return maiuscula(k.replace(/_/g, ' '));
  }
  // valor escrito para a pessoa, e como ela pode corrigir: 'nivel' | 'cert' | 'escolha' | 'texto' | '' (só apagar)
  function mostrar(f) {
    const v = String(f.valor), t = tipoDe(f.assunto), frase = f.curta || f.longa || '';
    if (t === 'nivel') return { texto: (NIVEIS.find(x => x[0] === v) || [0, v])[1], corrige: 'nivel' };
    if (t === 'cert') return { texto: CERT.find(x => x[0] === escolhaDe(f))[1], corrige: 'cert' };
    if (v === 'nao_salvo_contrario') return { texto: 'Não, a não ser que esteja no seu histórico', corrige: '' };
    if (v === 'Sim' || v === 'Não') return { texto: v, corrige: 'escolha' };
    if (f.assunto.startsWith('texto:')) return { texto: 'Pronto para as perguntas abertas', corrige: '' };
    if (f.assunto.startsWith('documento:')) { const d = v.replace(/\s+/g, ' '); return { texto: '•••• ' + d.slice(-2), corrige: 'texto', oculto: true }; }
    if (f.assunto === 'ultimo_salario' && Number.isFinite(Number(v))) return { texto: 'R$ ' + Number(v).toLocaleString('pt-BR'), corrige: 'texto' };
    return { texto: frase || v, corrige: f.assunto.startsWith('empresa:') ? '' : 'texto' };
  }
  function conhecidos(fatos) {
    const m = new Map();
    for (const f of (fatos || []).filter(vale)) { const c = CAIXAS[f.assunto.split(':')[0]] || 'Regras e disponibilidade'; if (!m.has(c)) m.set(c, []); m.get(c).push({ assunto: f.assunto, rotulo: rotuloDe(f.assunto), fato: f, ...mostrar(f) }); }
    for (const l of m.values()) l.sort((a, b) => a.rotulo.localeCompare(b.rotulo));
    return ORDEM_SABE.filter(c => m.has(c)).map(c => ({ nome: c, itens: m.get(c) }));
  }
  return Object.freeze({ NIVEIS, CERT, SN, pedidos, item, questionario, escolhaDe, fatoNovo, rotuloDe, mostrar, conhecidos, tipoDe, vale, ferramentas: ferr, certificacoes: cert });
});
