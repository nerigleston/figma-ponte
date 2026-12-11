// Servidor MCP (stdio) do figma-ponte: o mesmo controle do comando `figma`, exposto como ferramentas para
// qualquer agente que fale MCP (Claude Code, Codex, Cursor...). Sem dependências: só Bun.
// Registre com `figma instalar` (ou veja o README). Escreve só JSON-RPC no stdout; logs vão para o stderr.

import { spawn } from 'node:child_process';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { mkdirSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

const DIR = import.meta.dir;
const URL_PONTE = 'http://127.0.0.1:3055';
const TMP = process.env.TMPDIR || tmpdir();
const VERSOES = ['2026-07-28', '2025-11-25', '2025-06-18', '2025-03-26', '2024-11-05'];

const INSTRUCOES = `figma-ponte controla o Figma desktop por um plugin local ("Ponte Terminal").
- Comece por figma_status. Se vier conectado:false, peça ao usuário para abrir o arquivo no Figma desktop e rodar Plugins > Development > Ponte Terminal (⌥⌘P reabre). O plugin fecha quando ele troca de arquivo.
- Com plugin aberto em mais de um arquivo, passe "arquivo" (nome exato) em figma_run e figma_ver.
- figma_run executa JavaScript da Plugin API dentro de uma função async: use await, devolva com return, imprima com log(). Nós voltam como {id,name,type}.
- O manifesto usa documentAccess dynamic-page: use getNodeByIdAsync, figma.loadAllPagesAsync(), setCurrentPageAsync. Carregue a fonte antes de mexer em texto (figma.loadFontAsync).
- O script não é atômico: apague pelo nome o que a rodada anterior criou antes de recriar.
- Depois de criar ou mudar algo, chame figma_ver no quadro e olhe a imagem antes de dizer que terminou.
- figma_rest usa a API REST (precisa de token em ~/.config/figma/env): ler conta, arquivos, exportar, comentar. Ela não edita o canvas. Nunca mostre o token.
- Mais regras e tropeços de auto layout: docs/GUIA-AGENTE.md no repositório figma-ponte.`;

const FERRAMENTAS = [
  {
    name: 'figma_status',
    description: 'Mostra se o plugin Ponte Terminal está conectado, o arquivo e a página ativos e os arquivos com plugin aberto. Sobe o servidor local se precisar.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
    annotations: { readOnlyHint: true },
  },
  {
    name: 'figma_run',
    description: 'Executa JavaScript da Plugin API do Figma no arquivo aberto (dentro de uma função async; use return para devolver valor e log() para imprimir). Pode criar, mudar e apagar nós.',
    inputSchema: {
      type: 'object',
      properties: {
        codigo: { type: 'string', description: 'Código JS. Ex.: return figma.currentPage.selection' },
        arquivo: { type: 'string', description: 'Nome exato do arquivo, quando há plugin aberto em mais de um' },
      },
      required: ['codigo'],
      additionalProperties: false,
    },
    annotations: { destructiveHint: true },
  },
  {
    name: 'figma_ver',
    description: 'Exporta um nó como PNG e devolve a imagem para você olhar. Sem "no", usa a seleção atual. Use depois de cada mudança para conferir o resultado.',
    inputSchema: {
      type: 'object',
      properties: {
        no: { type: 'string', description: 'ID (ex.: 12:34) ou nome exato do nó. Vazio = seleção atual' },
        largura: { type: 'number', description: 'Largura da imagem em px (padrão 800; máx. 2400)' },
        salvar: { type: 'string', description: 'Caminho opcional para gravar o PNG também em disco' },
        arquivo: { type: 'string', description: 'Nome exato do arquivo, quando há plugin aberto em mais de um' },
      },
      additionalProperties: false,
    },
    annotations: { readOnlyHint: true },
  },
  {
    name: 'figma_rest',
    description: 'Roda um comando da API REST do figma-ponte (o mesmo do terminal). Ex.: ["eu"], ["arquivo","<url>"], ["exportar","<url>","<ids>","png","2","./saida"], ["comentarios","<url>"], ["api","/v1/files/KEY/components"]. Acrescente "--conta","nome" para outra conta.',
    inputSchema: {
      type: 'object',
      properties: { args: { type: 'array', items: { type: 'string' }, description: 'Argumentos do comando figma' } },
      required: ['args'],
      additionalProperties: false,
    },
  },
];

const noAr = async () => { try { return (await fetch(URL_PONTE + '/status', { signal: AbortSignal.timeout(1000) })).ok; } catch { return false; } };
const espera = (ms: number) => new Promise((r) => setTimeout(r, ms));

// sobe o servidor da ponte em segundo plano, nos mesmos arquivos de log e pid do comando `figma` (assim `figma parar` derruba)
async function garantirServidor() {
  if (await noAr()) return;
  const sh = `nohup "${process.execPath}" "${join(DIR, 'servidor.ts')}" >"${join(TMP, 'figma-ponte.log')}" 2>&1 & echo $! >"${join(TMP, 'figma-ponte.pid')}"`;
  spawn('/bin/sh', ['-c', sh], { detached: true, stdio: 'ignore' }).unref();
  for (let i = 0; i < 25 && !(await noAr()); i++) await espera(200);
  // o plugin aberto tenta reconectar a cada 2 s
  for (let i = 0; i < 15; i++) { if ((await status()).conectado) return; await espera(200); }
}
async function status() { return (await (await fetch(URL_PONTE + '/status')).json()) as Record<string, unknown>; }

async function rodar(codigo: string, arquivo?: string) {
  await garantirServidor();
  const q = arquivo ? '?arquivo=' + encodeURIComponent(arquivo) : '';
  const r = await fetch(URL_PONTE + '/run' + q, { method: 'POST', body: codigo, signal: AbortSignal.timeout(300_000) });
  return (await r.json()) as { ok: boolean; result?: unknown; error?: string; logs?: string[] };
}

const texto = (t: string, erro = false) => ({ content: [{ type: 'text', text: t }], ...(erro ? { isError: true } : {}) });

async function chamar(nome: string, a: Record<string, any>) {
  if (nome === 'figma_status') { await garantirServidor(); return texto(JSON.stringify(await status())); }
  if (nome === 'figma_run') {
    const r = await rodar(String(a.codigo ?? ''), a.arquivo);
    return texto(JSON.stringify(r, null, 1), !r.ok);
  }
  if (nome === 'figma_ver') {
    const largura = Math.min(2400, Math.max(100, Number(a.largura) || 800));
    const alvo = JSON.stringify(a.no ?? '');
    const codigo = `const q = ${alvo}; let n = null;
      if (q) { n = /^\\d+:\\d+/.test(q) ? await figma.getNodeByIdAsync(q) : null; if (!n) { await figma.loadAllPagesAsync(); n = figma.root.findOne(x => x.name === q); } }
      else n = figma.currentPage.selection[0];
      if (!n) throw new Error(q ? "Nó não encontrado: " + q : "Nada selecionado: passe 'no' ou selecione um quadro");
      if (!("exportAsync" in n)) throw new Error("Esse nó não exporta: " + n.type);
      const b = await n.exportAsync({ format: "PNG", constraint: { type: "WIDTH", value: Math.min(${largura}, Math.max(1, Math.round(n.width * 2))) } });
      return { id: n.id, nome: n.name, w: Math.round(n.width), h: Math.round(n.height), png: figma.base64Encode(b) };`;
    const r = await rodar(codigo, a.arquivo);
    if (!r.ok) return texto(r.error || 'erro', true);
    const { png, ...info } = r.result as { png: string } & Record<string, unknown>;
    if (a.salvar) { const p = resolve(String(a.salvar)); mkdirSync(dirname(p), { recursive: true }); writeFileSync(p, Buffer.from(png, 'base64')); (info as any).salvo = p; }
    return { content: [{ type: 'text', text: JSON.stringify(info) }, { type: 'image', data: png, mimeType: 'image/png' }] };
  }
  if (nome === 'figma_rest') {
    const args = (a.args as string[]) || [];
    if (!existsSync(join(DIR, 'rest.ts'))) return texto('rest.ts não encontrado', true);
    return await new Promise((ok) => {
      const p = spawn(process.execPath, [join(DIR, 'rest.ts'), ...args], { stdio: ['ignore', 'pipe', 'pipe'] });
      let out = '', err = '';
      p.stdout.on('data', (d) => (out += d)); p.stderr.on('data', (d) => (err += d));
      p.on('close', (c) => ok(texto((out + (err ? '\n' + err : '')).trim() || `(saiu com ${c})`, c !== 0)));
    });
  }
  return texto('Ferramenta desconhecida: ' + nome, true);
}

const enviar = (m: unknown) => process.stdout.write(JSON.stringify(m) + '\n');

async function tratar(m: any) {
  const { id, method, params } = m;
  if (id === undefined || id === null) return; // notificação (initialized, cancelled...)
  try {
    if (method === 'initialize') {
      const pedida = params?.protocolVersion;
      return enviar({ jsonrpc: '2.0', id, result: {
        protocolVersion: VERSOES.includes(pedida) ? pedida : '2025-06-18',
        capabilities: { tools: { listChanged: false } },
        serverInfo: { name: 'figma-ponte', version: '1.1.0' },
        instructions: INSTRUCOES,
      } });
    }
    if (method === 'ping') return enviar({ jsonrpc: '2.0', id, result: {} });
    if (method === 'tools/list') return enviar({ jsonrpc: '2.0', id, result: { tools: FERRAMENTAS } });
    if (method === 'tools/call') {
      try { return enviar({ jsonrpc: '2.0', id, result: await chamar(params?.name, params?.arguments || {}) }); }
      catch (e) { return enviar({ jsonrpc: '2.0', id, result: texto(String((e as Error)?.message || e), true) }); }
    }
    if (method === 'resources/list') return enviar({ jsonrpc: '2.0', id, result: { resources: [] } });
    if (method === 'prompts/list') return enviar({ jsonrpc: '2.0', id, result: { prompts: [] } });
    enviar({ jsonrpc: '2.0', id, error: { code: -32601, message: 'Método não suportado: ' + method } });
  } catch (e) {
    enviar({ jsonrpc: '2.0', id, error: { code: -32603, message: String(e) } });
  }
}

let resto = '';
process.stdin.setEncoding('utf8');
process.stdin.on('data', (pedaco: string) => {
  resto += pedaco;
  let i;
  while ((i = resto.indexOf('\n')) >= 0) {
    const linha = resto.slice(0, i).trim(); resto = resto.slice(i + 1);
    if (!linha) continue;
    let m; try { m = JSON.parse(linha); } catch { enviar({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'JSON inválido' } }); continue; }
    if (Array.isArray(m)) m.forEach(tratar); else tratar(m);
  }
});
process.stdin.on('end', () => process.exit(0));
console.error('figma-ponte MCP pronto');
