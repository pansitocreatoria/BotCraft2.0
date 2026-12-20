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

const HOST = ${JSON.stringify(config.host.trim())};
const PORT = ${Number(config.port)};
const USERNAME = ${JSON.stringify(config.username.trim())};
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

  bot.on('login', () => {
    console.log(\`[OK] ¡Conectado a \${HOST}:\${PORT}!\`);
  });

  bot.on('error', (err) => {
    console.log('[ERROR] ' + err.message);
  });

  bot.on('end', () => {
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
