// Roda dentro do Figma. Recebe código JS do servidor local (via ui.html) e executa com acesso à Plugin API.

figma.showUI(__html__, { width: 260, height: 84, themeColors: true });

function info() {
  return {
    type: 'hello',
    arquivo: figma.root.name,
    editor: figma.editorType,
    pagina: figma.currentPage ? figma.currentPage.name : null,
  };
}

function serializar(v, prof) {
  if (prof > 8) return '[...]';
  if (v === undefined) return null;
  if (typeof v === 'symbol') return 'mixed';
  if (typeof v === 'function') return '[função]';
  if (v === null || typeof v !== 'object') return v;
  if (v instanceof Uint8Array) return '[Uint8Array ' + v.length + ' bytes]';
  if (Array.isArray(v)) return v.map(function (x) { return serializar(x, prof + 1); });
  // Nó do Figma: devolve só o resumo
  if (typeof v.id === 'string' && typeof v.type === 'string' && 'removed' in v) {
    return { id: v.id, name: v.name, type: v.type };
  }
  var o = {};
  for (var k of Object.keys(v)) o[k] = serializar(v[k], prof + 1);
  return o;
}

figma.ui.onmessage = async function (msg) {
  if (msg.type === 'conectado') {
    figma.ui.postMessage(info());
    return;
  }
  if (msg.type !== 'run') return;

  var logs = [];
  function log() {
    var partes = [];
    for (var i = 0; i < arguments.length; i++) {
      var a = arguments[i];
      partes.push(typeof a === 'string' ? a : JSON.stringify(serializar(a, 0)));
    }
    logs.push(partes.join(' '));
  }

  try {
    var fn = eval('(async function (log) {\n' + msg.code + '\n})');
    var resultado = await fn(log);
    figma.ui.postMessage({ type: 'result', id: msg.id, ok: true, result: serializar(resultado, 0), logs: logs });
  } catch (e) {
    figma.ui.postMessage({
      type: 'result', id: msg.id, ok: false,
      error: String((e && e.stack) || e), logs: logs,
    });
  }
};

figma.on('currentpagechange', function () { figma.ui.postMessage(info()); });
