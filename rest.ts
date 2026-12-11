// Comandos da API REST do Figma (leitura da conta, exportação e comentários).
// Token e time padrão em ~/.config/figma/env:
//   FIGMA_TOKEN=figd_...
//   FIGMA_TEAM=1234567890   (opcional)

import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import { mkdirSync, existsSync, readFileSync } from 'node:fs';

const ENV = join(homedir(), '.config/figma/env');
const BASE = 'https://api.figma.com';

function lerEnv(): Record<string, string> {
  if (!existsSync(ENV)) return {};
  const out: Record<string, string> = {};
  for (const linha of readFileSync(ENV, 'utf8').split('\n')) {
    const m = linha.match(/^\s*([A-Z_]+)\s*=\s*"?([^"]*)"?\s*$/);
    if (m) out[m[1]] = m[2];
  }
  return out;
}

const env = lerEnv();

// --conta <nome> escolhe FIGMA_TOKEN_<NOME> / FIGMA_TEAM_<NOME>; sem ela, usa a padrão
const iConta = process.argv.indexOf('--conta');
const CONTA = iConta > -1 ? process.argv.splice(iConta, 2)[1]?.toUpperCase() : process.env.FIGMA_CONTA?.toUpperCase();
const suf = CONTA ? `_${CONTA}` : '';
if (CONTA && !env[`FIGMA_TOKEN${suf}`]) sair(`Conta "${CONTA.toLowerCase()}" não tem FIGMA_TOKEN${suf} em ${ENV}`);
const TOKEN = CONTA ? env[`FIGMA_TOKEN${suf}`] : (process.env.FIGMA_TOKEN || env.FIGMA_TOKEN);
const TIME_PADRAO = CONTA ? env[`FIGMA_TEAM${suf}`] : (process.env.FIGMA_TEAM || env.FIGMA_TEAM);

function sair(msg: string): never {
  console.error(msg);
  process.exit(1);
}

async function api(caminho: string, init: RequestInit = {}) {
  if (!TOKEN) sair('Sem token. Rode: figma token');
  const r = await fetch(BASE + caminho, {
    ...init,
    headers: { 'X-Figma-Token': TOKEN!, 'Content-Type': 'application/json', ...(init.headers || {}) },
  });
  const corpo = await r.text();
  let dados: any;
  try { dados = JSON.parse(corpo); } catch { dados = corpo; }
  if (!r.ok) sair(`Erro ${r.status} em ${caminho}: ${typeof dados === 'string' ? dados : JSON.stringify(dados)}`);
  return dados;
}

// Aceita chave pura ou URL (design/file/board/slides/proto/make). Devolve chave e node-id, se houver.
function chaveDe(entrada?: string): { key: string; node?: string } {
  if (!entrada) sair('Informe a URL ou a chave do arquivo.');
  const m = entrada.match(/figma\.com\/(?:design|file|board|slides|proto|make|deck)\/([A-Za-z0-9]+)(?:\/branch\/([A-Za-z0-9]+))?/);
  const key = m ? (m[2] || m[1]) : entrada;
  let node: string | undefined;
  try {
    const n = new URL(entrada).searchParams.get('node-id');
    if (n) node = n.replace('-', ':');
  } catch {}
  return { key, node };
}

function timeDe(entrada?: string): string {
  const t = entrada || TIME_PADRAO;
  if (!t) sair('Informe o ID ou a URL do time (ou defina FIGMA_TEAM em ~/.config/figma/env).');
  const m = t.match(/\/team\/(\d+)/);
  return m ? m[1] : t;
}

function data(iso?: string) {
  return iso ? new Date(iso).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : '';
}

const JSON_BRUTO = process.argv.includes('--json');
const args = process.argv.slice(2).filter((a) => a !== '--json');
const [cmd, ...resto] = args;

function mostrar(dados: unknown, legivel: () => void) {
  if (JSON_BRUTO) console.log(JSON.stringify(dados, null, 2));
  else legivel();
}

switch (cmd) {
  case 'eu': {
    const d = await api('/v1/me');
    mostrar(d, () => console.log(`${d.handle} <${d.email}>  id ${d.id}`));
    break;
  }

  case 'pastas': {
    const team = timeDe(resto[0]);
    const d = await api(`/v2/teams/${team}/folders`);
    mostrar(d, () => {
      for (const f of d.folders || []) console.log(`${f.id}\t${f.name}`);
    });
    break;
  }

  case 'subpastas': {
    if (!resto[0]) sair('Uso: figma subpastas <id_da_pasta>');
    const d = await api(`/v2/folders/${resto[0]}/folders`);
    mostrar(d, () => {
      for (const f of d.folders || []) console.log(`${f.id}\t${f.name}`);
    });
    break;
  }

  case 'arquivos': {
    if (!resto[0]) sair('Uso: figma arquivos <id_da_pasta>');
    const d = await api(`/v2/folders/${resto[0]}/files`);
    mostrar(d, () => {
      console.log(`# ${d.name}`);
      for (const f of d.files || []) console.log(`${f.key}\t${data(f.last_modified)}\t${f.name}`);
    });
    break;
  }

  case 'arquivo': {
    // Páginas e frames de primeiro nível, com IDs
    const { key } = chaveDe(resto[0]);
    const d = await api(`/v1/files/${key}?depth=2`);
    mostrar(d, () => {
      console.log(`${d.name}  (editado ${data(d.lastModified)}, versão ${d.version})`);
      for (const pagina of d.document?.children || []) {
        console.log(`\n[${pagina.id}] ${pagina.name}`);
        for (const n of pagina.children || []) console.log(`  ${n.id}\t${n.type}\t${n.name}`);
      }
    });
    break;
  }

  case 'nos': {
    // Detalhes de nós específicos
    const { key, node } = chaveDe(resto[0]);
    const ids = resto[1] || node;
    if (!ids) sair('Uso: figma nos <url|chave> <id1,id2> (ou URL com node-id)');
    const prof = resto[2] ? `&depth=${resto[2]}` : '';
    const d = await api(`/v1/files/${key}/nodes?ids=${encodeURIComponent(ids)}${prof}`);
    console.log(JSON.stringify(d.nodes, null, 2));
    break;
  }

  case 'exportar': {
    // figma exportar <url|chave> [ids] [formato] [escala] [pasta]
    const { key, node } = chaveDe(resto[0]);
    const ids = resto[1] && resto[1] !== '-' ? resto[1] : node;
    if (!ids) sair('Uso: figma exportar <url|chave> <id1,id2> [png|svg|jpg|pdf] [escala] [pasta]');
    const formato = resto[2] || 'png';
    const escala = resto[3] || '2';
    const pasta = resolve(resto[4] || '.');
    mkdirSync(pasta, { recursive: true });
    const d = await api(`/v1/images/${key}?ids=${encodeURIComponent(ids)}&format=${formato}&scale=${escala}`);
    if (d.err) sair(`Erro: ${d.err}`);
    for (const [id, url] of Object.entries<string | null>(d.images || {})) {
      if (!url) { console.error(`${id}: nada para renderizar`); continue; }
      const arq = join(pasta, `${id.replace(/[:;]/g, '-')}.${formato}`);
      await Bun.write(arq, await fetch(url));
      console.log(arq);
    }
    break;
  }

  case 'comentarios': {
    const { key } = chaveDe(resto[0]);
    const d = await api(`/v1/files/${key}/comments?as_md=true`);
    mostrar(d, () => {
      for (const c of d.comments || []) {
        const recuo = c.parent_id ? '    ↳ ' : '';
        const feito = c.resolved_at ? ' [resolvido]' : '';
        console.log(`${recuo}${c.id}  ${data(c.created_at)}  ${c.user?.handle}${feito}\n${recuo}  ${c.message.replace(/\n/g, `\n${recuo}  `)}`);
      }
    });
    break;
  }

  case 'comentar': {
    // figma comentar <url|chave> "mensagem" [id_do_comentario_pai]
    const { key, node } = chaveDe(resto[0]);
    if (!resto[1]) sair('Uso: figma comentar <url|chave> "mensagem" [responder_a_id]');
    const corpo: any = { message: resto[1] };
    if (resto[2]) corpo.comment_id = resto[2];
    else if (node) corpo.client_meta = { node_id: node, node_offset: { x: 0, y: 0 } };
    const d = await api(`/v1/files/${key}/comments`, { method: 'POST', body: JSON.stringify(corpo) });
    console.log(`comentário ${d.id} criado`);
    break;
  }

  case 'versoes': {
    const { key } = chaveDe(resto[0]);
    const d = await api(`/v1/files/${key}/versions`);
    mostrar(d, () => {
      for (const v of d.versions || []) console.log(`${v.id}\t${data(v.created_at)}\t${v.user?.handle}\t${v.label || ''}`);
    });
    break;
  }

  case 'abrir': {
    const { key, node } = chaveDe(resto[0]);
    const url = `https://www.figma.com/design/${key}${node ? `?node-id=${node.replace(':', '-')}` : ''}`;
    Bun.spawnSync(['open', '-a', 'Figma', url]);
    console.log(`abrindo ${url}`);
    break;
  }

  case 'api': {
    // Chamada crua: figma api /v1/files/KEY/components
    if (!resto[0]) sair('Uso: figma api <caminho> [metodo] [corpo_json]');
    const d = await api(resto[0], { method: resto[1] || 'GET', body: resto[2] });
    console.log(JSON.stringify(d, null, 2));
    break;
  }

  default:
    sair(`Comando desconhecido: ${cmd}`);
}
