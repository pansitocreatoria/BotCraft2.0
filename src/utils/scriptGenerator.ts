import type { BotConfig } from '../types/bot';

/**
 * Generates a standalone Node.js bot.js file matching the current dashboard
 * configuration. All dynamic values are serialized via JSON.stringify so quotes,
 * newlines, or special characters never break out of string literals.
 */
export function generateBotScript(config: BotConfig): string {
  const activeCommands = config.commands.filter((cmd) => cmd.enabled && cmd.trigger.trim());
  const versionLine = config.version.trim()
    ? `  version: ${JSON.stringify(config.version.trim())},\n`
    : '';
  const hostValue = config.host.trim() || 'server.aternos.me';
  const portValue = Number(config.port) || 25565;

  const commandMapLiteral = JSON.stringify(
    Object.fromEntries(activeCommands.map((cmd) => [cmd.trigger.trim(), cmd.response])),
    null,
    2,
  );

  const reconnectBlock = config.autoReconnect
    ? `
let reconnectTimer = null;

function scheduleReconnect() {
  if (reconnectTimer) return;
  console.log('[INFO] Reconectando en ${config.reconnectDelaySec}s...');
  reconnectTimer = setTimeout(() => {
    reconnectTimer = null;
    startBot();
  }, ${config.reconnectDelaySec * 1000});
}
`
    : '';

  const endReconnectCall = config.autoReconnect ? '\n    scheduleReconnect();' : '';

  return `const mineflayer = require('mineflayer');

const HOST = ${JSON.stringify(hostValue)};
const PORT = ${portValue};
const USERNAME = ${JSON.stringify(config.username.trim() || 'BotMinecraft')};
const ANTI_AFK = ${Boolean(config.antiAfk)};
const ECHO_ENABLED = ${Boolean(config.echoEnabled)};
const ECHO_TEMPLATE = ${JSON.stringify(config.echoTemplate)};

const COMMANDS = ${commandMapLiteral};

function formatMessage(template, vars) {
  return template
    .replaceAll('{host}', vars.host)
    .replaceAll('{port}', String(vars.port))
    .replaceAll('{username}', vars.username)
    .replaceAll('{message}', vars.message);
}
${reconnectBlock}
function startBot() {
  const bot = mineflayer.createBot({
    host: HOST,
    port: PORT,
    username: USERNAME,
${versionLine}    disableChatSigning: ${Boolean(config.disableChatSigning)},
  });

  let antiAfkTimer = null;
  let antiAfkStep = 0;

  function clearAntiAfk() {
    if (antiAfkTimer) {
      clearInterval(antiAfkTimer);
      antiAfkTimer = null;
    }
  }

  bot.on('login', () => {
    console.log(\`[OK] ¡Conectado a \${HOST}:\${PORT}!\`);
  });

  bot.on('spawn', () => {
    clearAntiAfk();
    if (!ANTI_AFK) return;
    antiAfkTimer = setInterval(() => {
      if (!bot.entity) return;
      antiAfkStep += 1;
      const yawOffset = antiAfkStep % 2 === 0 ? 0.35 : -0.35;
      bot.look(bot.entity.yaw + yawOffset, 0, true).catch(() => {});
      bot.swingArm('right');
      bot.setControlState('jump', true);
      setTimeout(() => bot.setControlState('jump', false), 250);
    }, 45000);
  });

  bot.on('error', (err) => {
    console.log('[ERROR] ' + err.message);
  });

  bot.on('end', () => {
    clearAntiAfk();
    console.log('[DESC] Bot se desconectó.');${endReconnectCall}
  });

  bot.on('kicked', (reason) => {
    const text = typeof reason === 'string' ? reason : JSON.stringify(reason);
    console.log('[KICKED] ' + text);
  });

  bot.on('chat', (username, message) => {
    if (username === bot.username) return;

    const trimmed = message.trim();
    const template = COMMANDS[trimmed];
    const vars = { host: HOST, port: PORT, username, message };

    if (template) {
      bot.chat(formatMessage(template, vars));
    } else if (ECHO_ENABLED && ECHO_TEMPLATE.trim()) {
      bot.chat(formatMessage(ECHO_TEMPLATE, vars));
    }
  });

  console.log('🕐 Bot activo. Esperando conexión...');
}

startBot();
`;
}

export function generateColabSnippet(config: BotConfig): string {
  const script = generateBotScript(config);
  return `# 1. Instalamos Node.js y la librería mineflayer
!apt-get update -qq > /dev/null
!apt-get install -y -qq nodejs npm > /dev/null
!npm init -y > /dev/null
!npm install mineflayer > /dev/null

# 2. Genera el archivo bot.js con tu configuración actual
code = r'''
${script.trimEnd()}
'''

with open('bot.js', 'w', encoding='utf-8') as f:
    f.write(code)

print("✅ Bot generado. Iniciando...")
!node bot.js
`;
}

export function generateTermuxSnippet(config: BotConfig): string {
  const activeCommands = config.commands.filter((cmd) => cmd.enabled && cmd.trigger.trim());
  const versionLine = config.version.trim()
    ? `  version: ${JSON.stringify(config.version.trim())},\n`
    : '';

  const commandMapLiteral = JSON.stringify(
    Object.fromEntries(activeCommands.map((cmd) => [cmd.trigger.trim(), cmd.response])),
    null,
    2,
  );

  // Seed servers.json only with servers explicitly added by the user (none hardcoded).
  const initialServers = config.servers.map((s) => ({ host: s.host, port: s.port }));
  if (
    config.host.trim() &&
    !initialServers.some(
      (s) => s.host.toLowerCase() === config.host.trim().toLowerCase() && s.port === config.port,
    )
  ) {
    initialServers.unshift({ host: config.host.trim(), port: config.port });
  }
  const activeIndex = config.host.trim()
    ? initialServers.findIndex(
        (s) => s.host.toLowerCase() === config.host.trim().toLowerCase() && s.port === config.port,
      )
    : -1;

  const initialServersJson = JSON.stringify(
    { activeIndex, servers: initialServers },
    null,
    2,
  );

  const reconnectBlock = config.autoReconnect
    ? `
let reconnectTimer = null;
function scheduleReconnect() {
  if (reconnectTimer) return;
  console.log('[INFO] Reconectando en ${config.reconnectDelaySec}s...');
  reconnectTimer = setTimeout(() => {
    reconnectTimer = null;
    startBot();
  }, ${config.reconnectDelaySec * 1000});
}
`
    : '';
  const endReconnectCall = config.autoReconnect ? '\n    scheduleReconnect();' : '';

  return `mkdir -p ~/lowedcraft-bot ~/.termux/boot && cd ~/lowedcraft-bot
DEBIAN_FRONTEND=noninteractive pkg update -y < /dev/null && DEBIAN_FRONTEND=noninteractive pkg install -y nodejs < /dev/null
[ -f package.json ] || npm init -y < /dev/null > /dev/null
npm install --no-audit --no-fund mineflayer < /dev/null

cat <<'LOWEDCRAFT_SERVERS_EOF' > ~/lowedcraft-bot/servers.json
${initialServersJson}
LOWEDCRAFT_SERVERS_EOF

cat <<'LOWEDCRAFT_SETTINGS_EOF' > ~/lowedcraft-bot/settings.json
${JSON.stringify(
    {
      username: config.username.trim() || 'BotMinecraft',
      version: config.version.trim(),
      disableChatSigning: Boolean(config.disableChatSigning),
      antiAfk: Boolean(config.antiAfk),
      echoEnabled: Boolean(config.echoEnabled),
      echoTemplate: config.echoTemplate,
      commands: activeCommands.map((c) => ({
        trigger: c.trigger.trim(),
        response: c.response,
      })),
    },
    null,
    2,
  )}
LOWEDCRAFT_SETTINGS_EOF

cat <<'LOWEDCRAFT_CLI_EOF' > ~/lowedcraft-bot/servers-cli.js
const fs = require('fs');
const path = require('path');

const FILE = path.join(__dirname, 'servers.json');

function load() {
  try {
    const parsed = JSON.parse(fs.readFileSync(FILE, 'utf8'));
    if (Array.isArray(parsed.servers)) {
      return {
        activeIndex: Number.isInteger(parsed.activeIndex) ? parsed.activeIndex : -1,
        servers: parsed.servers,
      };
    }
  } catch {}
  return { activeIndex: -1, servers: [] };
}

function save(data) {
  fs.writeFileSync(FILE, JSON.stringify(data, null, 2));
}

function parseLine(raw) {
  const text = String(raw || '').trim();
  const labeled = text.match(/^ip\\s*:\\s*"?([^\\s"]+)"?\\s+puerto\\s*:\\s*"?(\\d{1,5})"?$/i);
  const compact = text.match(/^([^\\s:"]+)(?::|\\s+)(\\d{1,5})$/);
  const match = labeled || compact;
  if (!match) return null;
  const host = match[1].trim();
  const port = Number.parseInt(match[2], 10);
  if (!host || !Number.isInteger(port) || port < 1 || port > 65535) return null;
  return { host, port };
}

const [, , action, ...rest] = process.argv;
const arg = rest.join(' ').trim();
const data = load();

if (action === 'current') {
  const srv = data.servers[data.activeIndex];
  console.log(srv ? srv.host + ':' + srv.port : '');
} else if (action === 'add') {
  const parsed = parseLine(arg);
  if (!parsed) {
    console.error('Formato invalido. Usa: IP:"server.aternos.me" Puerto:"00000"');
    process.exit(1);
  }
  let idx = data.servers.findIndex(
    (s) => s.host.toLowerCase() === parsed.host.toLowerCase() && s.port === parsed.port,
  );
  if (idx === -1) {
    data.servers.push(parsed);
    idx = data.servers.length - 1;
  }
  data.activeIndex = idx;
  save(data);
  console.log('Servidor activo: ' + parsed.host + ':' + parsed.port);
} else if (action === 'list') {
  if (data.servers.length === 0) {
    console.log('(No hay servidores guardados)');
  } else {
    data.servers.forEach((s, i) => {
      const mark = i === data.activeIndex ? ' [ACTIVO]' : '';
      console.log((i + 1) + ') IP:"' + s.host + '" Puerto:"' + s.port + '"' + mark);
    });
  }
} else if (action === 'select') {
  const idx = Number.parseInt(arg, 10) - 1;
  if (!Number.isInteger(idx) || idx < 0 || idx >= data.servers.length) {
    console.error('Numero de servidor no valido.');
    process.exit(1);
  }
  data.activeIndex = idx;
  save(data);
  const srv = data.servers[idx];
  console.log('Servidor cambiado a: ' + srv.host + ':' + srv.port);
} else if (action === 'remove') {
  const idx = Number.parseInt(arg, 10) - 1;
  if (!Number.isInteger(idx) || idx < 0 || idx >= data.servers.length) {
    console.error('Numero de servidor no valido.');
    process.exit(1);
  }
  const removed = data.servers.splice(idx, 1)[0];
  if (data.servers.length === 0) {
    data.activeIndex = -1;
  } else if (data.activeIndex === idx) {
    data.activeIndex = 0;
  } else if (data.activeIndex > idx) {
    data.activeIndex -= 1;
  }
  save(data);
  console.log('Eliminado: ' + removed.host + ':' + removed.port);
}
LOWEDCRAFT_CLI_EOF

cat <<'LOWEDCRAFT_PANEL_EOF' > ~/lowedcraft-bot/panel.js
const http = require('http');
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');

const DIR = __dirname;
const SERVERS_FILE = path.join(DIR, 'servers.json');
const SETTINGS_FILE = path.join(DIR, 'settings.json');
const PID_FILE = path.join(DIR, 'bot.pid');
const LOG_FILE = path.join(DIR, 'bot.log');
const PORT = 3000;

function readJson(file, fallback) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return fallback; }
}

function writeJson(file, data) {
  fs.writeFileSync(file, JSON.stringify(data, null, 2));
}

function parseServerLine(raw) {
  const text = String(raw || '').trim();
  const labeled = text.match(/^ip\\s*:\\s*"?([^\\s"]+)"?\\s+puerto\\s*:\\s*"?(\\d{1,5})"?$/i);
  const compact = text.match(/^([^\\s:"]+)(?::|\\s+)(\\d{1,5})$/);
  const match = labeled || compact;
  if (!match) return null;
  const host = match[1].trim();
  const port = Number.parseInt(match[2], 10);
  if (!host || host.length > 253 || !Number.isInteger(port) || port < 1 || port > 65535) return null;
  return { host, port };
}

function getBotPid() {
  try {
    const pid = Number.parseInt(fs.readFileSync(PID_FILE, 'utf8').trim(), 10);
    if (!Number.isInteger(pid) || pid <= 0) return null;
    process.kill(pid, 0);
    return pid;
  } catch {
    try { fs.unlinkSync(PID_FILE); } catch {}
    return null;
  }
}

function getLogs() {
  try {
    const text = fs.readFileSync(LOG_FILE, 'utf8');
    return text.split('\\n').slice(-120).join('\\n');
  } catch {
    return '';
  }
}

function sendJson(res, status, data) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(data));
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 65536) { reject(new Error('Body too large')); req.destroy(); }
    });
    req.on('end', () => {
      try { resolve(raw ? JSON.parse(raw) : {}); } catch { resolve({}); }
    });
  });
}

const HTML = \`<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>Control del Bot</title>
<style>
  *{box-sizing:border-box;font-family:system-ui,-apple-system,sans-serif}
  body{margin:0;background:#0b0f14;color:#f1f5f9;padding:16px}
  .wrap{max-width:720px;margin:0 auto;display:flex;flex-direction:column;gap:14px}
  .card{background:#121820;border:1px solid #222c38;border-radius:12px;padding:16px}
  h1,h2{margin:0 0 6px;font-size:18px}
  .muted{color:#94a3b8;font-size:13px;margin:0}
  .row{display:flex;gap:10px;align-items:center;flex-wrap:wrap;justify-content:space-between}
  button{border:0;border-radius:8px;padding:10px 16px;font-weight:600;cursor:pointer;font-size:14px}
  .on{background:#16a34a;color:#fff}
  .off{background:#dc2626;color:#fff}
  .sec{background:#1e293b;color:#e2e8f0;border:1px solid #334155}
  button:disabled{opacity:.45;cursor:not-allowed}
  input{width:100%;background:#0a0e14;border:1px solid #273244;color:#f1f5f9;border-radius:8px;padding:10px 12px;font-family:monospace;font-size:14px}
  .srv{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:10px 0;border-top:1px solid #1f2936}
  .mono{font-family:monospace;font-size:13px}
  pre{background:#0a0e14;border:1px solid #1f2936;border-radius:8px;padding:12px;height:260px;overflow:auto;font-family:monospace;font-size:12px;line-height:1.5;margin:10px 0 0;white-space:pre-wrap}
  .ok{color:#4ade80}.err{color:#f87171}
</style>
</head>
<body>
<div class="wrap">
  <div class="card row">
    <div>
      <h1 id="statusTitle">Apagado</h1>
      <p class="muted mono" id="activeInfo">Sin servidor seleccionado</p>
    </div>
    <button id="toggleBtn" class="on">Encender bot</button>
  </div>

  <div class="card">
    <h2>Servidores (IP y Puerto)</h2>
    <p class="muted">Formato: <span class="mono">IP:"server.aternos.me" Puerto:"00000"</span></p>
    <div class="row" style="margin-top:10px;flex-wrap:nowrap">
      <input id="srvInput" placeholder='IP:"server.aternos.me" Puerto:"00000"' />
      <button id="addBtn" class="sec" style="white-space:nowrap">Agregar</button>
    </div>
    <p id="msg" class="muted" style="margin-top:8px"></p>
    <div id="srvList" style="margin-top:8px"></div>
  </div>

  <div class="card">
    <div class="row">
      <h2>Consola en vivo</h2>
      <button id="clearBtn" class="sec" style="padding:6px 12px;font-size:12px">Limpiar</button>
    </div>
    <pre id="logs"></pre>
  </div>
  <p class="muted" style="text-align:center;font-size:11px;margin:4px 0 12px">
    Creado por <b>Elpansitoxd12 / adrian152011</b> · <a href="https://www.tiktok.com/@adrian152011" target="_blank" style="color:#38bdf8;text-decoration:none">TikTok: @adrian152011</a> · Con ayuda de <b>Gemini AI</b>
  </p>
</div>
<script>
const $ = (id) => document.getElementById(id);
let state = { running: false, activeIndex: -1, servers: [], username: 'BotMinecraft', logs: '' };

async function api(url, method, body) {
  const res = await fetch(url, {
    method: method || 'GET',
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  return res.json();
}

function render() {
  $('statusTitle').textContent = state.running ? 'Encendido' : 'Apagado';
  $('statusTitle').className = state.running ? 'ok' : '';
  const active = state.servers[state.activeIndex];
  $('activeInfo').textContent = active ? active.host + ':' + active.port + ' · ' + state.username : 'Sin servidor seleccionado';
  $('toggleBtn').textContent = state.running ? 'Apagar bot' : 'Encender bot';
  $('toggleBtn').className = state.running ? 'off' : 'on';

  const list = $('srvList');
  list.innerHTML = '';
  if (!state.servers.length) {
    const empty = document.createElement('p');
    empty.className = 'muted';
    empty.textContent = 'No hay servidores guardados.';
    list.appendChild(empty);
  } else {
    state.servers.forEach((s, i) => {
      const row = document.createElement('div');
      row.className = 'srv';
      const label = document.createElement('span');
      label.className = 'mono';
      label.textContent = 'IP:"' + s.host + '" Puerto:"' + s.port + '"';
      const actions = document.createElement('div');
      actions.className = 'row';
      if (i === state.activeIndex) {
        const tag = document.createElement('span');
        tag.className = 'ok';
        tag.style.fontSize = '12px';
        tag.textContent = 'Activo';
        actions.appendChild(tag);
      } else {
        const sel = document.createElement('button');
        sel.className = 'sec';
        sel.style.padding = '6px 10px';
        sel.style.fontSize = '12px';
        sel.textContent = 'Usar';
        sel.disabled = state.running;
        sel.onclick = async () => { await api('/api/select', 'POST', { index: i }); refresh(); };
        actions.appendChild(sel);
      }
      const del = document.createElement('button');
      del.className = 'sec';
      del.style.padding = '6px 10px';
      del.style.fontSize = '12px';
      del.textContent = 'Borrar';
      del.disabled = state.running && i === state.activeIndex;
      del.onclick = async () => { await api('/api/remove', 'POST', { index: i }); refresh(); };
      actions.appendChild(del);
      row.appendChild(label);
      row.appendChild(actions);
      list.appendChild(row);
    });
  }

  const pre = $('logs');
  const atBottom = pre.scrollHeight - pre.scrollTop - pre.clientHeight < 40;
  pre.textContent = state.logs || 'Sin registros todavia.';
  if (atBottom) pre.scrollTop = pre.scrollHeight;
}

async function refresh() {
  state = await api('/api/state');
  render();
}

$('toggleBtn').onclick = async () => {
  const res = await api(state.running ? '/api/stop' : '/api/start', 'POST');
  $('msg').textContent = res.error || '';
  $('msg').className = res.error ? 'err' : 'muted';
  await refresh();
};

$('addBtn').onclick = async () => {
  const res = await api('/api/add', 'POST', { line: $('srvInput').value });
  if (res.error) {
    $('msg').textContent = res.error;
    $('msg').className = 'err';
  } else {
    $('msg').textContent = 'Servidor guardado.';
    $('msg').className = 'ok';
    $('srvInput').value = '';
  }
  await refresh();
};

$('clearBtn').onclick = async () => {
  await api('/api/clear-logs', 'POST');
  await refresh();
};

refresh();
setInterval(refresh, 2000);
</script>
</body>
</html>\`;

const handleRequest = async (req, res) => {
  const url = req.url.split('?')[0];
  if (req.method === 'GET' && url === '/') {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(HTML);
    return;
  }
  if (req.method === 'GET' && url === '/api/state') {
    const srvData = readJson(SERVERS_FILE, { activeIndex: -1, servers: [] });
    const cfg = readJson(SETTINGS_FILE, { username: 'BotMinecraft' });
    sendJson(res, 200, {
      running: Boolean(getBotPid()),
      activeIndex: srvData.activeIndex,
      servers: srvData.servers || [],
      username: cfg.username || 'BotMinecraft',
      logs: getLogs(),
    });
    return;
  }
  if (req.method === 'POST' && url === '/api/start') {
    if (getBotPid()) return sendJson(res, 200, { ok: true });
    const srvData = readJson(SERVERS_FILE, { activeIndex: -1, servers: [] });
    const active = srvData.servers && srvData.servers[srvData.activeIndex];
    if (!active) return sendJson(res, 400, { error: 'Agrega o selecciona un servidor primero.' });
    const out = fs.openSync(LOG_FILE, 'a');
    const child = spawn('node', [path.join(DIR, 'bot.js')], {
      detached: true,
      stdio: ['ignore', out, out],
    });
    child.unref();
    fs.writeFileSync(PID_FILE, String(child.pid));
    return sendJson(res, 200, { ok: true });
  }
  if (req.method === 'POST' && url === '/api/stop') {
    const pid = getBotPid();
    if (pid) { try { process.kill(pid); } catch {} }
    try { fs.unlinkSync(PID_FILE); } catch {}
    return sendJson(res, 200, { ok: true });
  }
  if (req.method === 'POST' && url === '/api/add') {
    const body = await readBody(req);
    const parsed = parseServerLine(body.line);
    if (!parsed) return sendJson(res, 400, { error: 'Formato invalido. Usa: IP:"server.aternos.me" Puerto:"00000"' });
    const data = readJson(SERVERS_FILE, { activeIndex: -1, servers: [] });
    let idx = data.servers.findIndex(
      (s) => s.host.toLowerCase() === parsed.host.toLowerCase() && s.port === parsed.port,
    );
    if (idx === -1) { data.servers.push(parsed); idx = data.servers.length - 1; }
    if (!getBotPid()) data.activeIndex = idx;
    writeJson(SERVERS_FILE, data);
    return sendJson(res, 200, { ok: true });
  }
  if (req.method === 'POST' && url === '/api/select') {
    if (getBotPid()) return sendJson(res, 400, { error: 'Apaga el bot antes de cambiar de servidor.' });
    const body = await readBody(req);
    const data = readJson(SERVERS_FILE, { activeIndex: -1, servers: [] });
    const idx = Number(body.index);
    if (!Number.isInteger(idx) || idx < 0 || idx >= data.servers.length) {
      return sendJson(res, 400, { error: 'Servidor no valido.' });
    }
    data.activeIndex = idx;
    writeJson(SERVERS_FILE, data);
    return sendJson(res, 200, { ok: true });
  }
  if (req.method === 'POST' && url === '/api/remove') {
    const body = await readBody(req);
    const data = readJson(SERVERS_FILE, { activeIndex: -1, servers: [] });
    const idx = Number(body.index);
    if (!Number.isInteger(idx) || idx < 0 || idx >= data.servers.length) {
      return sendJson(res, 400, { error: 'Servidor no valido.' });
    }
    if (getBotPid() && idx === data.activeIndex) {
      return sendJson(res, 400, { error: 'Apaga el bot antes de borrar el servidor activo.' });
    }
    data.servers.splice(idx, 1);
    if (!data.servers.length) data.activeIndex = -1;
    else if (data.activeIndex === idx) data.activeIndex = 0;
    else if (data.activeIndex > idx) data.activeIndex -= 1;
    writeJson(SERVERS_FILE, data);
    return sendJson(res, 200, { ok: true });
  }
  if (req.method === 'POST' && url === '/api/clear-logs') {
    fs.writeFileSync(LOG_FILE, '');
    return sendJson(res, 200, { ok: true });
  }
  res.writeHead(404);
  res.end('Not found');
};

const server = http.createServer(handleRequest);
server.on('error', (err) => {
  console.error('Error HTTP 127.0.0.1:', err.message);
});
server.listen(PORT, '127.0.0.1', () => {
  console.log('Panel visual listo en http://localhost:' + PORT);
});

const server6 = http.createServer(handleRequest);
server6.on('error', () => {});
server6.listen(PORT, '::1', () => {});
LOWEDCRAFT_PANEL_EOF

cat <<'LOWEDCRAFT_BOT_EOF_9417' > ~/lowedcraft-bot/bot.js
const fs = require('fs');
const path = require('path');
const mineflayer = require('mineflayer');

function loadActiveServer() {
  const file = path.join(__dirname, 'servers.json');
  const data = JSON.parse(fs.readFileSync(file, 'utf8'));
  const srv = Array.isArray(data.servers) ? data.servers[data.activeIndex] : null;
  if (!srv || !srv.host || !srv.port) {
    console.log('[ERROR] Sin servidor configurado. Abre el menu (bot) y agrega uno.');
    process.exit(1);
  }
  return srv;
}

const ACTIVE = loadActiveServer();
const HOST = ACTIVE.host;
const PORT = Number(ACTIVE.port);
const USERNAME = ${JSON.stringify(config.username.trim() || 'BotMinecraft')};
const ANTI_AFK = ${Boolean(config.antiAfk)};
const ECHO_ENABLED = ${Boolean(config.echoEnabled)};
const ECHO_TEMPLATE = ${JSON.stringify(config.echoTemplate)};

const COMMANDS = ${commandMapLiteral};

function formatMessage(template, vars) {
  return template
    .replaceAll('{host}', vars.host)
    .replaceAll('{port}', String(vars.port))
    .replaceAll('{username}', vars.username)
    .replaceAll('{message}', vars.message);
}
${reconnectBlock}
function startBot() {
  const bot = mineflayer.createBot({
    host: HOST,
    port: PORT,
    username: USERNAME,
${versionLine}    disableChatSigning: ${Boolean(config.disableChatSigning)},
  });

  let antiAfkTimer = null;
  let antiAfkStep = 0;

  function clearAntiAfk() {
    if (antiAfkTimer) {
      clearInterval(antiAfkTimer);
      antiAfkTimer = null;
    }
  }

  bot.on('login', () => {
    console.log(\`[OK] ¡Conectado a \${HOST}:\${PORT}!\`);
  });

  bot.on('spawn', () => {
    clearAntiAfk();
    if (!ANTI_AFK) return;
    antiAfkTimer = setInterval(() => {
      if (!bot.entity) return;
      antiAfkStep += 1;
      const yawOffset = antiAfkStep % 2 === 0 ? 0.35 : -0.35;
      bot.look(bot.entity.yaw + yawOffset, 0, true).catch(() => {});
      bot.swingArm('right');
      bot.setControlState('jump', true);
      setTimeout(() => bot.setControlState('jump', false), 250);
    }, 45000);
  });

  bot.on('error', (err) => {
    console.log('[ERROR] ' + err.message);
  });

  bot.on('end', () => {
    clearAntiAfk();
    console.log('[DESC] Bot se desconectó.');${endReconnectCall}
  });

  bot.on('kicked', (reason) => {
    const text = typeof reason === 'string' ? reason : JSON.stringify(reason);
    console.log('[KICKED] ' + text);
  });

  bot.on('chat', (username, message) => {
    if (username === bot.username) return;
    const trimmed = message.trim();
    const template = COMMANDS[trimmed];
    const vars = { host: HOST, port: PORT, username, message };
    if (template) {
      bot.chat(formatMessage(template, vars));
    } else if (ECHO_ENABLED && ECHO_TEMPLATE.trim()) {
      bot.chat(formatMessage(ECHO_TEMPLATE, vars));
    }
  });

  console.log(\`🕐 Bot activo. Conectando a \${HOST}:\${PORT}...\`);
}

startBot();
LOWEDCRAFT_BOT_EOF_9417

cat <<'LOWEDCRAFT_MENU_EOF' > ~/lowedcraft-bot/menu.sh
#!/data/data/com.termux/files/usr/bin/bash
DIR="$HOME/lowedcraft-bot"
PID_FILE="$DIR/bot.pid"
PANEL_PID="$DIR/panel.pid"
LOG_FILE="$DIR/bot.log"
CLI="$DIR/servers-cli.js"

ensure_panel() {
  if [ -f "$PANEL_PID" ] && kill -0 "$(cat "$PANEL_PID")" 2>/dev/null; then
    return
  fi
  termux-wake-lock 2>/dev/null || true
  nohup node "$DIR/panel.js" > "$DIR/panel.log" 2>&1 &
  echo $! > "$PANEL_PID"
}

is_running() {
  [ -f "$PID_FILE" ] && kill -0 "$(cat "$PID_FILE")" 2>/dev/null
}

add_server_prompt() {
  echo 'Escribe el servidor con el formato: IP:"server.aternos.me" Puerto:"00000"'
  read -r -p "> " line
  node "$CLI" add "$line"
}

start_bot() {
  if is_running; then
    echo "El bot ya esta encendido."
    return
  fi
  CURRENT=$(node "$CLI" current)
  if [ -z "$CURRENT" ]; then
    echo "No hay ningun servidor configurado."
    add_server_prompt || return
    CURRENT=$(node "$CLI" current)
  fi
  termux-wake-lock 2>/dev/null || true
  nohup node "$DIR/bot.js" > "$LOG_FILE" 2>&1 &
  echo $! > "$PID_FILE"
  echo "Bot encendido en segundo plano ($CURRENT)."
}

stop_bot() {
  if is_running; then
    kill "$(cat "$PID_FILE")" 2>/dev/null || true
    rm -f "$PID_FILE"
    echo "Bot apagado."
  else
    rm -f "$PID_FILE"
    echo "El bot ya estaba apagado."
  fi
}

manage_servers() {
  if is_running; then
    echo "Primero apaga el bot (opcion 2) para cambiar de servidor."
    return
  fi
  echo ""
  node "$CLI" list
  echo "Escribe el numero para seleccionarlo, 'b1' para borrar el 1, o Enter para volver:"
  read -r -p "> " choice
  if [ -z "$choice" ]; then return; fi
  case "$choice" in
    b*) node "$CLI" remove "\${choice#b}" ;;
    *) node "$CLI" select "$choice" ;;
  esac
}

ensure_panel

if [ "$1" = "start" ]; then start_bot; exit 0; fi
if [ "$1" = "stop" ]; then stop_bot; exit 0; fi
if [ "$1" = "web" ]; then
  termux-open-url "http://localhost:3000" 2>/dev/null || echo "Abre http://localhost:3000 en tu navegador."
  exit 0
fi

while true; do
  CURRENT=$(node "$CLI" current)
  echo ""
  echo "=== Control del Bot (Panel web: http://localhost:3000) ==="
  if is_running; then echo "Estado: ENCENDIDO"; else echo "Estado: APAGADO"; fi
  if [ -n "$CURRENT" ]; then echo "Servidor: $CURRENT"; else echo "Servidor: (ninguno)"; fi
  echo "1) Encender bot"
  echo "2) Apagar bot"
  echo '3) Agregar servidor (IP:"server.aternos.me" Puerto:"00000")'
  echo "4) Cambiar o borrar servidor guardado"
  echo "5) Ver registros (Ctrl+C para volver)"
  echo "6) Abrir interfaz visual en el navegador (localhost:3000)"
  echo "7) Salir del menu"
  read -r -p "Elige una opcion: " opt
  case "$opt" in
    1) start_bot ;;
    2) stop_bot ;;
    3)
      if is_running; then
        echo "Primero apaga el bot (opcion 2) para cambiar de servidor."
      else
        add_server_prompt
      fi
      ;;
    4) manage_servers ;;
    5)
      touch "$LOG_FILE"
      trap '' INT
      sh -c 'trap - INT; exec tail -n 30 -f "$1"' _ "$LOG_FILE"
      trap - INT
      ;;
    6)
      termux-open-url "http://localhost:3000" 2>/dev/null || echo "Abre http://localhost:3000 en Chrome o Brave."
      ;;
    7) exit 0 ;;
    *) echo "Opcion no valida." ;;
  esac
done
LOWEDCRAFT_MENU_EOF
chmod +x ~/lowedcraft-bot/menu.sh

ln -sf ~/lowedcraft-bot/menu.sh "$PREFIX/bin/bot"

cat <<'LOWEDCRAFT_BOOT_EOF' > ~/.termux/boot/lowedcraft-bot.sh
#!/data/data/com.termux/files/usr/bin/bash
termux-wake-lock 2>/dev/null || true
~/lowedcraft-bot/menu.sh start
LOWEDCRAFT_BOOT_EOF
chmod +x ~/.termux/boot/lowedcraft-bot.sh

if [ -f ~/lowedcraft-bot/panel.pid ]; then
  kill "$(cat ~/lowedcraft-bot/panel.pid)" 2>/dev/null || true
  rm -f ~/lowedcraft-bot/panel.pid
fi

echo "Instalacion lista. Escribe 'bot' para abrir el menu o entra a http://localhost:3000 en tu navegador."
~/lowedcraft-bot/menu.sh
`;
}
