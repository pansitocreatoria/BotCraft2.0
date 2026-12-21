# 🤖 LowedCraft Bot — Minecraft 24/7 en Android (Termux + APK)

<p align="center">
  <img src="public/assets/images/voxel_bot_avatar_1797807874232.jpg" alt="LowedCraft Bot" width="160" style="border-radius: 24px;" />
</p>

<p align="center">
  <b>Mantén tu servidor de Minecraft (Aternos y otros hosts) encendido 24/7 sin pagar nada y sin necesidad de tener tu PC prendida.</b><br>
  Todo directamente desde tu celular Android mediante <b>Termux</b> y una <b>App visual con interfaz gráfica (APK)</b>.
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Minecraft-Java%20Edition-green?style=for-the-badge&logo=minecraft" alt="Minecraft Java" />
  <img src="https://img.shields.io/badge/Plataforma-Android%20%2F%20Termux-blue?style=for-the-badge&logo=android" alt="Android Termux" />
  <img src="https://img.shields.io/badge/Creador-Elpansitoxd12%20%2F%20adrian152011-9333ea?style=for-the-badge" alt="Creador" />
  <a href="https://www.tiktok.com/@adrian152011" target="_blank"><img src="https://img.shields.io/badge/TikTok-%40adrian152011-000000?style=for-the-badge&logo=tiktok" alt="TikTok" /></a>
  <img src="https://img.shields.io/badge/Desarrollo-Gemini%20AI%20Studio-4285F4?style=for-the-badge&logo=google" alt="Gemini AI" />
</p>

---

## ✨ Características Principales

* 🛡️ **Anti-AFK Inteligente:** El bot realiza micro-movimientos de cámara, simula golpes suaves y pequeños saltos cada 45 segundos, evitando al 100% que Aternos lo expulse por inactividad (`multiplayer.disconnect.idling`).
* 📱 **App Android con Interfaz Visual (APK):** Olvídate de escribir comandos difíciles cada vez que quieras jugar. Controla tu bot con botones de **Encender**, **Apagar** y una consola en vivo desde tu pantalla.
* 🌐 **Soporte Multi-Servidor:** Agrega y cambia entre múltiples servidores fácilmente con el formato:
  `IP:"server.aternos.me" Puerto:"00000"`.
* 🔄 **Reconexión Automática:** Si el servidor de Minecraft se reinicia o se cae por mantenimiento, el bot reintenta conectarse solo hasta que vuelva a estar en línea.
* 🔋 **Ultra Bajo Consumo:** Funciona en segundo plano con *Wake Lock* activo para que el teléfono no suspenda el bot ni gaste batería excesiva mientras la pantalla está apagada.

---

## 📲 Guía de Instalación Paso a Paso (Desde Cero)

Sigue estos sencillos pasos para dejar todo funcionando en menos de 5 minutos:

### Paso 1: Instalar la App en tu Celular
1. Descarga el archivo **`LowedCraftBot.apk`** desde la sección [Releases](../../releases) o [Actions](../../actions) de este repositorio.
2. Instálalo en tu celular Android (habilita la instalación de orígenes desconocidos si tu teléfono te lo solicita).

### Paso 2: Descargar Termux
Descarga e instala **Termux** en tu teléfono:
* 👉 **Recomendado:** Descárgalo gratis desde [F-Droid](https://f-droid.org/es/packages/com.termux/) (la versión de Google Play Store está desactualizada y puede dar errores de paquetes).

---

### Paso 3: Configurar Termux (1 solo comando)
Abre **Termux**, copia el siguiente bloque completo de código, pégalo en la pantalla de Termux y presiona **Enter**:

```bash
mkdir -p ~/lowedcraft-bot ~/.termux/boot && cd ~/lowedcraft-bot
DEBIAN_FRONTEND=noninteractive pkg update -y < /dev/null && DEBIAN_FRONTEND=noninteractive pkg install -y nodejs < /dev/null
[ -f package.json ] || npm init -y < /dev/null > /dev/null
npm install --no-audit --no-fund mineflayer < /dev/null

cat <<'EOF' > ~/lowedcraft-bot/servers.json
{
  "activeIndex": -1,
  "servers": []
}
EOF

cat <<'EOF' > ~/lowedcraft-bot/settings.json
{
  "username": "BotMinecraft",
  "antiAfk": true,
  "disableChatSigning": true
}
EOF

cat <<'EOF' > ~/lowedcraft-bot/panel.js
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

const readJson = (f, fb) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return fb; } };
const writeJson = (f, d) => fs.writeFileSync(f, JSON.stringify(d, null, 2));

function parseServerLine(raw) {
  const text = String(raw || '').trim();
  const m = text.match(/^ip\s*:\s*"?([^\s"]+)"?\s+puerto\s*:\s*"?(\d{1,5})"?$/i) || text.match(/^([^\s:"]+)(?::|\s+)(\d{1,5})$/);
  if (!m) return null;
  const host = m[1].trim(), port = Number.parseInt(m[2], 10);
  return host && port >= 1 && port <= 65535 ? { host, port } : null;
}

function getBotPid() {
  try {
    const pid = Number.parseInt(fs.readFileSync(PID_FILE, 'utf8').trim(), 10);
    if (pid > 0) { process.kill(pid, 0); return pid; }
  } catch {}
  try { fs.unlinkSync(PID_FILE); } catch {}
  return null;
}

const getLogs = () => { try { return fs.readFileSync(LOG_FILE, 'utf8').split('\n').slice(-120).join('\n'); } catch { return ''; } };
const sendJson = (res, s, d) => { res.writeHead(s, { 'Content-Type': 'application/json; charset=utf-8' }); res.end(JSON.stringify(d)); };
const readBody = (req) => new Promise((ok) => { let r = ''; req.on('data', (c) => r += c); req.on('end', () => { try { ok(r ? JSON.parse(r) : {}); } catch { ok({}); } }); });

const HTML = `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Control del Bot</title><style>*{box-sizing:border-box;font-family:system-ui,sans-serif}body{margin:0;background:#0b0f14;color:#f1f5f9;padding:16px}.wrap{max-width:720px;margin:0 auto;display:flex;flex-direction:column;gap:14px}.card{background:#121820;border:1px solid #222c38;border-radius:12px;padding:16px}h1,h2{margin:0 0 6px;font-size:18px}.muted{color:#94a3b8;font-size:13px;margin:0}.row{display:flex;gap:10px;align-items:center;flex-wrap:wrap;justify-content:space-between}button{border:0;border-radius:8px;padding:10px 16px;font-weight:600;font-size:14px;cursor:pointer}.on{background:#16a34a;color:#fff}.off{background:#dc2626;color:#fff}.sec{background:#1e293b;color:#e2e8f0;border:1px solid #334155}button:disabled{opacity:.45}input{width:100%;background:#0a0e14;border:1px solid #273244;color:#f1f5f9;border-radius:8px;padding:10px 12px;font-family:monospace;font-size:14px}.srv{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:10px 0;border-top:1px solid #1f2936}.mono{font-family:monospace;font-size:13px}pre{background:#0a0e14;border:1px solid #1f2936;border-radius:8px;padding:12px;height:260px;overflow:auto;font-family:monospace;font-size:12px;margin:10px 0 0;white-space:pre-wrap}.ok{color:#4ade80}.err{color:#f87171}</style></head><body><div class="wrap"><div class="card row"><div><h1 id="st">Apagado</h1><p class="muted mono" id="info">Sin servidor seleccionado</p></div><button id="tog" class="on">Encender bot</button></div><div class="card"><h2>Servidores (IP y Puerto)</h2><p class="muted">Formato: <span class="mono">IP:"server.aternos.me" Puerto:"00000"</span></p><div class="row" style="margin-top:10px;flex-wrap:nowrap"><input id="in" placeholder='IP:"server.aternos.me" Puerto:"00000"'><button id="add" class="sec" style="white-space:nowrap">Agregar</button></div><p id="msg" class="muted" style="margin-top:8px"></p><div id="list" style="margin-top:8px"></div></div><div class="card"><div class="row"><h2>Consola en vivo</h2><button id="clr" class="sec" style="padding:6px 12px;font-size:12px">Limpiar</button></div><pre id="logs"></pre></div><p class="muted" style="text-align:center;font-size:11px;margin:4px 0 12px">Creado por <b>Elpansitoxd12 / adrian152011</b> · <a href="https://www.tiktok.com/@adrian152011" target="_blank" style="color:#38bdf8;text-decoration:none">TikTok: @adrian152011</a> · Con ayuda de <b>Gemini AI</b></p></div><script>const $=id=>document.getElementById(id);let S={running:false,activeIndex:-1,servers:[],username:'BotMinecraft',logs:''};const api=(u,m,b)=>fetch(u,{method:m||'GET',headers:b?{'Content-Type':'application/json'}:void 0,body:b?JSON.stringify(b):void 0}).then(r=>r.json());function render(){$('st').textContent=S.running?'Encendido':'Apagado';$('st').className=S.running?'ok':'';const a=S.servers[S.activeIndex];$('info').textContent=a?a.host+':'+a.port+' · '+S.username:'Sin servidor seleccionado';$('tog').textContent=S.running?'Apagar bot':'Encender bot';$('tog').className=S.running?'off':'on';const l=$('list');l.innerHTML='';if(!S.servers.length){l.innerHTML='<p class="muted">No hay servidores guardados.</p>';}else{S.servers.forEach((s,i)=>{const d=document.createElement('div');d.className='srv';d.innerHTML='<span class="mono"></span><div class="row"></div>';d.firstChild.textContent='IP:"'+s.host+'" Puerto:"'+s.port+'"';const act=d.lastChild;if(i===S.activeIndex){act.innerHTML='<span class="ok" style="font-size:12px">Activo</span>';}else{const b=document.createElement('button');b.className='sec';b.style.cssText='padding:6px 10px;font-size:12px';b.textContent='Usar';b.disabled=S.running;b.onclick=async()=>{await api('/api/select','POST',{index:i});ref();};act.appendChild(b);}const del=document.createElement('button');del.className='sec';del.style.cssText='padding:6px 10px;font-size:12px';del.textContent='Borrar';del.disabled=S.running&&i===S.activeIndex;del.onclick=async()=>{await api('/api/remove','POST',{index:i});ref();};act.appendChild(del);l.appendChild(d);});}const p=$('logs');p.textContent=S.logs||'Sin registros todavia.';p.scrollTop=p.scrollHeight;}async function ref(){S=await api('/api/state');render();}$('tog').onclick=async()=>{const r=await api(S.running?'/api/stop':'/api/start','POST');$('msg').textContent=r.error||'';$('msg').className=r.error?'err':'muted';ref();};$('add').onclick=async()=>{const r=await api('/api/add','POST',{line:$('in').value});$('msg').textContent=r.error||'Servidor guardado.';$('msg').className=r.error?'err':'ok';if(!r.error)$('in').value='';ref();};$('clr').onclick=async()=>{await api('/api/clear-logs','POST');ref();};ref();setInterval(ref,2000);</script></body></html>`;

const handler = async (req, res) => {
  const url = req.url.split('?')[0];
  if (req.method === 'GET' && url === '/') { res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); return res.end(HTML); }
  if (req.method === 'GET' && url === '/api/state') {
    const s = readJson(SERVERS_FILE, { activeIndex: -1, servers: [] });
    const c = readJson(SETTINGS_FILE, { username: 'BotMinecraft' });
    return sendJson(res, 200, { running: Boolean(getBotPid()), activeIndex: s.activeIndex, servers: s.servers || [], username: c.username || 'BotMinecraft', logs: getLogs() });
  }
  if (req.method === 'POST' && url === '/api/start') {
    if (getBotPid()) return sendJson(res, 200, { ok: true });
    const s = readJson(SERVERS_FILE, { activeIndex: -1, servers: [] });
    if (!s.servers || !s.servers[s.activeIndex]) return sendJson(res, 400, { error: 'Agrega o selecciona un servidor primero.' });
    const out = fs.openSync(LOG_FILE, 'a');
    const child = spawn('node', [path.join(DIR, 'bot.js')], { detached: true, stdio: ['ignore', out, out] });
    child.unref(); fs.writeFileSync(PID_FILE, String(child.pid));
    return sendJson(res, 200, { ok: true });
  }
  if (req.method === 'POST' && url === '/api/stop') {
    const pid = getBotPid(); if (pid) { try { process.kill(pid); } catch {} }
    try { fs.unlinkSync(PID_FILE); } catch {}
    return sendJson(res, 200, { ok: true });
  }
  if (req.method === 'POST' && url === '/api/add') {
    const body = await readBody(req), p = parseServerLine(body.line);
    if (!p) return sendJson(res, 400, { error: 'Formato invalido. Usa: IP:"server.aternos.me" Puerto:"00000"' });
    const d = readJson(SERVERS_FILE, { activeIndex: -1, servers: [] });
    let idx = d.servers.findIndex((x) => x.host.toLowerCase() === p.host.toLowerCase() && x.port === p.port);
    if (idx === -1) { d.servers.push(p); idx = d.servers.length - 1; }
    if (!getBotPid()) d.activeIndex = idx;
    writeJson(SERVERS_FILE, d); return sendJson(res, 200, { ok: true });
  }
  if (req.method === 'POST' && url === '/api/select') {
    if (getBotPid()) return sendJson(res, 400, { error: 'Apaga el bot antes de cambiar de servidor.' });
    const body = await readBody(req), d = readJson(SERVERS_FILE, { activeIndex: -1, servers: [] }), idx = Number(body.index);
    if (!Number.isInteger(idx) || idx < 0 || idx >= d.servers.length) return sendJson(res, 400, { error: 'Servidor no valido.' });
    d.activeIndex = idx; writeJson(SERVERS_FILE, d); return sendJson(res, 200, { ok: true });
  }
  if (req.method === 'POST' && url === '/api/remove') {
    const body = await readBody(req), d = readJson(SERVERS_FILE, { activeIndex: -1, servers: [] }), idx = Number(body.index);
    if (!Number.isInteger(idx) || idx < 0 || idx >= d.servers.length) return sendJson(res, 400, { error: 'Servidor no valido.' });
    if (getBotPid() && idx === d.activeIndex) return sendJson(res, 400, { error: 'Apaga el bot antes de borrar el servidor activo.' });
    d.servers.splice(idx, 1);
    if (!d.servers.length) d.activeIndex = -1; else if (d.activeIndex === idx) d.activeIndex = 0; else if (d.activeIndex > idx) d.activeIndex -= 1;
    writeJson(SERVERS_FILE, d); return sendJson(res, 200, { ok: true });
  }
  if (req.method === 'POST' && url === '/api/clear-logs') { fs.writeFileSync(LOG_FILE, ''); return sendJson(res, 200, { ok: true }); }
  res.writeHead(404); res.end('Not found');
};

const s4 = http.createServer(handler); s4.on('error', (e) => console.error(e.message)); s4.listen(PORT, '127.0.0.1');
const s6 = http.createServer(handler); s6.on('error', () => {}); s6.listen(PORT, '::1');
EOF

cat <<'EOF' > ~/lowedcraft-bot/bot.js
const fs = require('fs');
const path = require('path');
const mineflayer = require('mineflayer');

function loadServer() {
  try {
    const d = JSON.parse(fs.readFileSync(path.join(__dirname, 'servers.json'), 'utf8'));
    return (d.servers && d.servers[d.activeIndex]) || null;
  } catch { return null; }
}

const srv = loadServer();
if (!srv || !srv.host || !srv.port) {
  console.log('[ERROR] Sin servidor configurado. Abre la app y agrega uno.');
  process.exit(1);
}

let cfg = { username: 'BotMinecraft', antiAfk: true, disableChatSigning: true };
try { cfg = Object.assign(cfg, JSON.parse(fs.readFileSync(path.join(__dirname, 'settings.json'), 'utf8'))); } catch {}

let reconnectTimer = null;
function scheduleReconnect() {
  if (reconnectTimer) return;
  console.log('[INFO] Reconectando en 5s...');
  reconnectTimer = setTimeout(() => { reconnectTimer = null; startBot(); }, 5000);
}

function startBot() {
  const bot = mineflayer.createBot({
    host: srv.host,
    port: Number(srv.port),
    username: cfg.username || 'BotMinecraft',
    disableChatSigning: Boolean(cfg.disableChatSigning),
  });

  let afkTimer = null, afkStep = 0;
  const clearAfk = () => { if (afkTimer) { clearInterval(afkTimer); afkTimer = null; } };

  bot.on('login', () => console.log(`[OK] ¡Conectado a ${srv.host}:${srv.port}!`));
  bot.on('spawn', () => {
    clearAfk();
    if (!cfg.antiAfk) return;
    afkTimer = setInterval(() => {
      if (!bot.entity) return;
      afkStep += 1;
      const yawOffset = afkStep % 2 === 0 ? 0.35 : -0.35;
      bot.look(bot.entity.yaw + yawOffset, 0, true).catch(() => {});
      bot.swingArm('right');
      bot.setControlState('jump', true);
      setTimeout(() => bot.setControlState('jump', false), 250);
    }, 45000);
  });
  bot.on('error', (err) => console.log('[ERROR] ' + err.message));
  bot.on('end', () => { clearAfk(); console.log('[DESC] Bot desconectado.'); scheduleReconnect(); });
  bot.on('kicked', (r) => console.log('[KICKED] ' + (typeof r === 'string' ? r : JSON.stringify(r))));

  console.log(`🕐 Conectando a ${srv.host}:${srv.port}...`);
}

startBot();
EOF

cat <<'EOF' > ~/lowedcraft-bot/menu.sh
#!/data/data/com.termux/files/usr/bin/bash
DIR="$HOME/lowedcraft-bot"
PID_FILE="$DIR/panel.pid"
ensure_panel() {
  if [ -f "$PID_FILE" ] && kill -0 "$(cat "$PID_FILE")" 2>/dev/null; then return; fi
  termux-wake-lock 2>/dev/null || true
  nohup node "$DIR/panel.js" > "$DIR/panel.log" 2>&1 &
  echo $! > "$PID_FILE"
}
ensure_panel
echo "=== Panel de LowedCraft Bot encendido ==="
echo "Abre tu app LowedCraft Bot o entra a http://localhost:3000"
EOF
chmod +x ~/lowedcraft-bot/menu.sh
ln -sf ~/lowedcraft-bot/menu.sh "$PREFIX/bin/bot"

termux-wake-lock 2>/dev/null || true
~/lowedcraft-bot/menu.sh
```

---

### Paso 4: ¡Conectar y Jugar!
1. **Minimiza Termux** (usa el botón de inicio de tu celular, **no le des a Exit** para que se mantenga en segundo plano con su notificación de *wake lock*).
2. Abre la app **`LowedCraft Bot`** en tu pantalla de inicio (o entra a `http://localhost:3000` en tu navegador móvil).
3. En la casilla de texto, agrega tu servidor con el formato:
   ```text
   IP:"tuservidor.aternos.me" Puerto:"12345"
   ```
4. Presiona el botón **Agregar** y luego toca **Encender bot**.
5. ¡Listo! Verás en la consola que el bot entra al servidor y comenzará su rutina de Anti-AFK. Tu servidor de Aternos se mantendrá encendido día y noche.

---

## ⚡ Consejos de Optimización de Batería

Para evitar que tu teléfono cierre Termux mientras duermes o tienes la pantalla bloqueada:

1. **Xiaomi / Redmi / POCO (MIUI / HyperOS):**
   * Mantén presionado el ícono de Termux > **Información de la aplicación** > **Ahorro de batería** > Elige **"Sin restricciones"**.
   * Activa también el **Inicio automático**.
2. **Samsung (One UI):**
   * Ajustes > Cuidado del dispositivo > Batería > Límites de uso en segundo plano > Añade Termux a **"Aplicaciones que nunca se suspenden"**.
3. **Motorola / Pixel / Android Puro:**
   * Ajustes > Apps > Termux > Batería > Selecciona **"Sin restricciones"**.

---

## ❓ Preguntas Frecuentes

### ¿Qué hago si reinicié el teléfono o cerré Termux por error?
Solo abre Termux, escribe:
```bash
bot
```
y presiona Enter. Luego abre tu app `LowedCraft Bot` y dale a **Encender bot**.

### ¿Qué significa el error `ERR_CONNECTION_REFUSED`?
Significa que la app no encuentra el servidor local porque Termux fue cerrado. Solo abre Termux, ejecuta `bot`, y vuelve a abrir la app.

### ¿Cómo desinstalo o borro todo de Termux para empezar de cero?
Pega este comando en Termux:
```bash
pkill -f "node.*bot" 2>/dev/null || true
pkill -f "node.*panel" 2>/dev/null || true
rm -rf ~/lowedcraft-bot "$PREFIX/bin/bot" ~/.termux/boot/lowedcraft-bot.sh
```

---

## 👑 Créditos y Agradecimientos

* 🎮 **Creador & Desarrollador Principal:** **Elpansitoxd12 / adrian152011**
* 📱 **TikTok Oficial:** [@adrian152011](https://www.tiktok.com/@adrian152011) *(¡Sígueme para más tutoriales y novedades de Minecraft!)*
* 🧠 **Desarrollo y Arquitectura de Código:** Creado y optimizado en colaboración con Inteligencia Artificial (**Google AI Studio / Gemini**).
* ⛏️ **Motor Minecraft:** Basado en la librería de código abierto [Mineflayer](https://github.com/PrismarineJS/mineflayer).

---

## 📄 Licencia
Este proyecto es libre y de código abierto bajo la licencia MIT. Puedes usarlo, compartirlo y modificarlo libremente dando los créditos correspondientes.

