# figma-ponte: instruções para agentes

Vale para Codex, Cursor, Claude Code e qualquer agente que leia `AGENTS.md`.

## O que é

Ponte entre um agente e o Figma desktop. Um plugin de desenvolvimento ("Ponte Terminal") recebe JavaScript de um servidor local e executa com a Plugin API. Há três portas de entrada para o mesmo servidor:

- `mcp.ts`: servidor MCP (stdio) com as ferramentas `figma_status`, `figma_run`, `figma_ver` e `figma_rest`. É o que Claude Code, Codex e Cursor usam depois de `figma instalar`.
- `figma`: CLI em bash, para quem prefere shell.
- `rest.ts`: comandos da API REST (conta, arquivos, exportar, comentar).

## Para usar o Figma

Siga `docs/GUIA-AGENTE.md`. O essencial:

1. `figma_status` (ou `figma status`). Se vier `conectado:false`, peça ao usuário para abrir o arquivo e rodar Plugins → Development → Ponte Terminal (`⌥⌘P`).
2. Inspecione um quadro existente antes de criar.
3. Scripts idempotentes: apague pelo nome o que a rodada anterior criou.
4. Depois de cada mudança, olhe a imagem (`figma_ver`) antes de dizer que terminou.
5. Nunca mostre o token da API REST (`~/.config/figma/env`).

## Para mexer no código deste repositório

- Sem dependências: não crie `package.json` nem `node_modules`. Tudo roda com Bun e as APIs nativas.
- O servidor escuta só em `127.0.0.1:3055`. Não abra para a rede.
- `mcp.ts` só pode escrever mensagens JSON-RPC no stdout, uma por linha. Log vai para o stderr.
- O plugin roda dentro do Figma: `plugin/code.js` é JavaScript simples, sem módulos. O manifesto usa `documentAccess: dynamic-page`.
- Testes rápidos:
  - `bash -n figma` confere a sintaxe do CLI.
  - Conversa MCP simulada: mande `initialize`, `tools/list` e um `tools/call` de `figma_status` por stdin para `bun mcp.ts` e confira as respostas.
  - Com o plugin aberto: `figma status` e `figma run 'return figma.root.name'`.
- Escreva em português do Brasil, sem travessão no meio da frase.
