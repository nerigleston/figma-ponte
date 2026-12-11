// Servidor local que liga o terminal ao plugin "Ponte Terminal" aberto no Figma.
// POST /run  (corpo = código JS)  -> executa no Figma e devolve JSON
// GET  /status                     -> diz se o plugin está conectado

import type { ServerWebSocket } from 'bun';

const PORTA = 3055;
const TEMPO_LIMITE_MS = 120_000;

// Pode haver mais de um plugin aberto (um por arquivo). Os comandos vão para o último que deu sinal
// (abriu, trocou de página ou de seleção), e o status mostra esse mesmo arquivo.
const abertos = new Map<ServerWebSocket<unknown>, Record<string, unknown>>();
let plugin: ServerWebSocket<unknown> | null = null;
let contexto: Record<string, unknown> = {};
const ativar = (ws: ServerWebSocket<unknown> | null) => { plugin = ws; contexto = ws ? abertos.get(ws) ?? {} : {}; };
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
      return Response.json({ conectado: !!plugin, ...contexto, abertos: [...abertos.values()].map((c) => c.arquivo ?? '?') });
    }

    if (url.pathname === '/run' && req.method === 'POST') {
      // ?arquivo=Nome escolhe o plugin daquele arquivo quando há mais de um aberto
      const pedido = url.searchParams.get('arquivo');
      let alvo = plugin;
      if (pedido) {
        alvo = [...abertos].find(([, c]) => c.arquivo === pedido)?.[0] ?? null;
        if (!alvo) return Response.json({ ok: false, error: `Nenhum plugin aberto no arquivo ${pedido}. Abertos: ${[...abertos.values()].map((c) => c.arquivo).join(', ') || 'nenhum'}` }, { status: 503 });
      }
      if (!alvo) {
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
        alvo!.send(JSON.stringify({ type: 'run', id, code }));
      });
      return Response.json(resposta);
    }

    return new Response('figma-ponte: use /run ou /status', { status: 404 });
  },
  websocket: {
    open(ws) {
      abertos.set(ws, {});
      ativar(ws);
      console.log('plugin conectado');
    },
    message(ws, dados) {
      const msg = JSON.parse(String(dados));
      if (msg.type === 'hello') {
        const { type, ...resto } = msg;
        abertos.set(ws, resto);
        ativar(ws);
        console.log('arquivo:', contexto.arquivo, '| página:', contexto.pagina);
      } else if (msg.type === 'result') {
        const { type, id, ...resto } = msg;
        pendentes.get(id)?.(resto);
        pendentes.delete(id);
      }
    },
    close(ws) {
      abertos.delete(ws);
      if (plugin === ws) ativar([...abertos.keys()].at(-1) ?? null);
      console.log('plugin desconectado; ativo:', contexto.arquivo ?? 'nenhum');
    },
  },
});

console.log(`figma-ponte ouvindo em http://127.0.0.1:${PORTA}`);
