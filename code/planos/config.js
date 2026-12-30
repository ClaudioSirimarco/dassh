// Fonte única dos planos mostrados na página. Trocar texto aqui muda a tela inteira.
// Com a venda desligada, a página mostra o preço anunciado em "previsto". Com a venda ligada, vale só o que vem do banco
// (tabela code_planos) pela função code-assinar: ao abrir a venda, grave lá os mesmos valores.
// Este arquivo é público: nunca coloque segredo nele. Passo a passo para ligar: docs/VENDA-E-TESTE.md, no repositório do produto.
window.DASSH_PLANOS = {
  nuvem: "https://hxrdhetvrejiyrfdcfjo.supabase.co",
  chavePublica: "sb_publishable_v8iFSJ-BblooLQidj2XXyw_iQ63m5GR",
  vendas: { ligada: false },            // true só depois de publicar as funções, definir o preço e ligar code_config.vendas_ligadas
  // forma "email": monta a mensagem no aparelho da pessoa, sem servidor (igual ao Talent). "servidor": só depois de publicar as funções e testar o envio.
  teste: { aberto: true, dias: 15, forma: "email" },   // dias: o mesmo de code_config.teste_dias
  planos: [
    {
      id: "gratuito", nome: "Gratuito", icone: "M4 5h16v14H4zM8 10l3 2.5L8 15M13 15h4",
      para: "Para conhecer o produto e para o que continua com você depois do teste.",
      preco: "R$ 0",
      inclui: ["Entrada pelo navegador, com a conta DASSH", "Demonstrações com ambientes simulados", "Seus arquivos, gravações e relatórios continuam no seu computador"],
      nota: "Os limites deste plano ainda não foram definidos. Hoje o app não bloqueia recursos por plano."
    },
    {
      id: "pro", nome: "Pro", icone: "M14 2 4 14h7l-1 8L20 9h-7Z", destaque: true,
      para: "Para quem trabalha por conta própria, do vibe coding à operação em produção.",
      ofertas: ["pro_mensal", "pro_anual"],
      previsto: [{ centavos: 4990, periodo: "mensal" }, { centavos: 49900, periodo: "anual", nota: "equivale a 10 meses" }],
      inclui: ["Terminal local, SSH e serial em abas, pelo DASSH Conector", "Claude Code, Codex, Gemini CLI e Copilot CLI, com a sua conta em cada um", "Azure CLI, Google Cloud e AWS CLI", "Gravação da sessão com replay",
        "Evidências com SHA-256 e relatório em PDF", "Sessão ao vivo cifrada de ponta a ponta", "Skills de consulta para redes e servidores", "Cofre de senhas no seu computador"]
    },
    {
      id: "empresas", nome: "Empresas", icone: "M3 22H21M5 22V3H15V22M15 9H20V22M8 7H12M8 11H12M8 15H12",
      para: "Para equipes, empresas e bancos que acompanham o trabalho de quem vem de fora.",
      preco: "R$ 99,90", prefixo: "a partir de", detalhe: "por pessoa, por mês · mínimo de 3 pessoas",
      inclui: ["Tudo o que está no Pro", "Acompanhar ao vivo o que o fornecedor executa", "Aprovar cada participante e escolher quem digita", "Conferir gravação, logs e PDF antes do aceite"],
      contato: "mailto:suporte@dassh.com.br?subject=DASSH%20Code%20para%20empresas"
    }
  ]
};
