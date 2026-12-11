// Servidor local que liga o terminal ao plugin "Ponte Terminal" aberto no Figma.
// POST /run  (corpo = código JS)  -> executa no Figma e devolve JSON
// GET  /status                     -> diz se o plugin está conectado

import type { ServerWebSocket } from 'bun';

const PORTA = 3055;
const TEMPO_LIMITE_MS = 120_000;

let plugin: ServerWebSocket<unknown> | null = null;
let contexto: Record<string, unknown> = {};
const pendentes = new Map<string, (r: unknown) => void>();

Bun.serve({
  hostname: '127.0.0.1',
  port: PORTA,
  idleTimeout: 150,
  async fetch(req, server) {
    const url = new URL(req.url);

    if (url.pathname === '/ws') {
      if (server.upgrade(req)) return;
      return new Response('upgrade falhou', { status: 400 });
    }

    if (url.pathname === '/status') {
      return Response.json({ conectado: !!plugin, ...contexto });
    }

    if (url.pathname === '/run' && req.method === 'POST') {
      if (!plugin) {
        return Response.json(
          { ok: false, error: 'Plugin não conectado. Abra no Figma: Plugins > Development > Ponte Terminal' },
          { status: 503 },
        );
      }
      const code = await req.text();
      const id = crypto.randomUUID();
      const resposta = await new Promise((resolve) => {
        const t = setTimeout(() => {
          pendentes.delete(id);
          resolve({ ok: false, error: `Sem resposta em ${TEMPO_LIMITE_MS / 1000}s` });
        }, TEMPO_LIMITE_MS);
        pendentes.set(id, (r) => { clearTimeout(t); resolve(r); });
        plugin!.send(JSON.stringify({ type: 'run', id, code }));
      });
      return Response.json(resposta);
    }

    return new Response('figma-ponte: use /run ou /status', { status: 404 });
  },
  websocket: {
    open(ws) {
      plugin = ws;
      console.log('plugin conectado');
    },
    message(_ws, dados) {
      const msg = JSON.parse(String(dados));
      if (msg.type === 'hello') {
        const { type, ...resto } = msg;
        contexto = resto;
        console.log('arquivo:', contexto.arquivo, '| página:', contexto.pagina);
      } else if (msg.type === 'result') {
        const { type, id, ...resto } = msg;
        pendentes.get(id)?.(resto);
        pendentes.delete(id);
      }
    },
    close(ws) {
      if (plugin === ws) {
        plugin = null;
        contexto = {};
        console.log('plugin desconectado');
      }
    },
  },
});

console.log(`figma-ponte ouvindo em http://127.0.0.1:${PORTA}`);
