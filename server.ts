import crypto from 'node:crypto';
import dns from 'node:dns/promises';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { createRequire } from 'node:module';
import express, { type Request, type Response } from 'express';
import { createServer as createViteServer } from 'vite';
import type { Bot } from 'mineflayer';
import type {
  BotCommand,
  BotConfig,
  BotLogEntry,
  BotStateSnapshot,
  BotStatus,
  LogLevel,
  SavedServer,
} from './src/types/bot.ts';

const require = createRequire(import.meta.url);
const mineflayer = require('mineflayer') as typeof import('mineflayer');

const PORT = Number(process.env.PORT) || 3000;
const MAX_LOGS = 300;
const MAX_COMMANDS = 40;
const MAX_SERVERS = 30;
const DATA_DIR = path.resolve(process.cwd(), 'data');
const CONFIG_FILE = path.resolve(DATA_DIR, 'bot-config.json');

const DEFAULT_COMMANDS: BotCommand[] = [
  {
    id: 'cmd-help',
    trigger: '!help',
    response: 'Comandos: !status !rules !ip',
    enabled: true,
  },
  {
    id: 'cmd-status',
    trigger: '!status',
    response: '🟢 {host}:{port}',
    enabled: true,
  },
  {
    id: 'cmd-rules',
    trigger: '!rules',
    response: '📜 Reglas: 1) Respetar 2) No grief 3) No hacks',
    enabled: true,
  },
  {
    id: 'cmd-ip',
    trigger: '!ip',
    response: 'IP: {host}:{port}',
    enabled: true,
  },
];

const DEFAULT_CONFIG: BotConfig = {
  host: '',
  port: 25565,
  servers: [],
  username: 'BotMinecraft',
  version: '',
  disableChatSigning: true,
  antiAfk: true,
  autoReconnect: false,
  reconnectDelaySec: 15,
  echoEnabled: true,
  echoTemplate: '👋 {username}: {message}',
  commands: DEFAULT_COMMANDS,
};

function sanitizeSingleLine(input: unknown, maxLength: number): string {
  if (typeof input !== 'string') return '';
  return input.replace(/[\r\n\0\x00-\x1F\x7F]+/g, ' ').trim().slice(0, maxLength);
}

function isPrivateOrReservedIPv4(ip: string): boolean {
  const parts = ip.split('.').map((n) => Number.parseInt(n, 10));
  if (parts.length !== 4 || parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)) {
    return true;
  }
  const [a, b] = parts;
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 100 && b >= 64 && b <= 127) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 192 && b === 0) return true;
  if (a === 198 && (b === 18 || b === 19)) return true;
  if (a >= 224) return true;
  return false;
}

function isPrivateOrReservedIPv6(ip: string): boolean {
  const normalized = ip.toLowerCase();
  if (normalized === '::' || normalized === '::1') return true;
  if (normalized.startsWith('fc') || normalized.startsWith('fd')) return true;
  if (
    normalized.startsWith('fe8') ||
    normalized.startsWith('fe9') ||
    normalized.startsWith('fea') ||
    normalized.startsWith('feb')
  ) {
    return true;
  }
  if (normalized.startsWith('::ffff:')) {
    const mapped = normalized.slice('::ffff:'.length);
    if (net.isIPv4(mapped)) {
      return isPrivateOrReservedIPv4(mapped);
    }
  }
  return false;
}

function isBlockedIp(ip: string): boolean {
  const family = net.isIP(ip);
  if (family === 4) return isPrivateOrReservedIPv4(ip);
  if (family === 6) return isPrivateOrReservedIPv6(ip);
  return true;
}

function validateHostSyntax(rawHost: string): { ok: true; host: string } | { ok: false; error: string } {
  const host = sanitizeSingleLine(rawHost, 253).toLowerCase();
  if (!host) {
    return { ok: false, error: 'El host del servidor es obligatorio.' };
  }
  if (
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal')
  ) {
    return { ok: false, error: 'No se permiten direcciones locales o internas.' };
  }
  const ipFamily = net.isIP(host);
  if (ipFamily > 0) {
    if (isBlockedIp(host)) {
      return { ok: false, error: 'La dirección IP debe ser pública (no privada ni loopback).' };
    }
    return { ok: true, host };
  }
  const hostnameRegex =
    /^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/;
  if (!hostnameRegex.test(host)) {
    return {
      ok: false,
      error: 'Ingresa un dominio o IP válida (por ejemplo: LowedCraft.aternos.me).',
    };
  }
  return { ok: true, host: sanitizeSingleLine(rawHost, 253) };
}

async function verifyPublicDns(host: string): Promise<{ ok: true } | { ok: false; error: string }> {
  if (net.isIP(host) > 0) {
    return isBlockedIp(host)
      ? { ok: false, error: 'La dirección IP no es pública.' }
      : { ok: true };
  }
  try {
    const records = await dns.lookup(host, { all: true });
    if (records.length === 0) {
      return { ok: false, error: `No se pudo resolver el dominio ${host}.` };
    }
    for (const record of records) {
      if (isBlockedIp(record.address)) {
        return {
          ok: false,
          error: 'El dominio apunta a una dirección privada o restringida.',
        };
      }
    }
    return { ok: true };
  } catch (err) {
    const code = (err as NodeJS.ErrnoException)?.code;
    if (code === 'ENOTFOUND' || code === 'EAI_AGAIN') {
      // Allow mineflayer to emit its own connection error only if DNS resolution fails later?
      // Better: fail fast with a clear, safe Spanish message.
      return {
        ok: false,
        error: `No se encontró el servidor ${host}. Verifica el dominio o si Aternos está encendido.`,
      };
    }
    return { ok: false, error: `Error al resolver ${host}.` };
  }
}

function validateConfigInput(input: unknown): { ok: true; config: BotConfig } | { ok: false; error: string } {
  if (!input || typeof input !== 'object') {
    return { ok: false, error: 'Configuración inválida.' };
  }
  const raw = input as Record<string, unknown>;

  const rawHost = typeof raw.host === 'string' ? sanitizeSingleLine(raw.host, 253) : '';
  let resolvedHost = '';
  if (rawHost) {
    const hostResult = validateHostSyntax(rawHost);
    if (!hostResult.ok) return hostResult;
    resolvedHost = hostResult.host;
  }

  const portNum = raw.port === undefined || raw.port === '' ? 25565 : Number(raw.port);
  if (!Number.isInteger(portNum) || portNum < 1 || portNum > 65535) {
    return { ok: false, error: 'El puerto debe ser un número entero entre 1 y 65535.' };
  }

  const rawServers = Array.isArray(raw.servers) ? raw.servers : [];
  if (rawServers.length > MAX_SERVERS) {
    return { ok: false, error: `Se permiten hasta ${MAX_SERVERS} servidores guardados.` };
  }

  const servers: SavedServer[] = [];
  const seenServers = new Set<string>();
  for (const item of rawServers) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const srvHostRaw = typeof obj.host === 'string' ? obj.host : '';
    const srvHostCheck = validateHostSyntax(srvHostRaw);
    if (!srvHostCheck.ok) {
      return { ok: false, error: srvHostCheck.error };
    }
    const srvPort = Number(obj.port);
    if (!Number.isInteger(srvPort) || srvPort < 1 || srvPort > 65535) {
      return { ok: false, error: 'Cada servidor guardado debe tener un puerto entre 1 y 65535.' };
    }
    const key = `${srvHostCheck.host.toLowerCase()}:${srvPort}`;
    if (seenServers.has(key)) continue;
    seenServers.add(key);
    servers.push({
      id: sanitizeSingleLine(obj.id, 48) || `srv-${crypto.randomUUID().slice(0, 8)}`,
      host: srvHostCheck.host,
      port: srvPort,
    });
  }

  const username = sanitizeSingleLine(raw.username, 16);
  if (!/^[A-Za-z0-9_]{3,16}$/.test(username)) {
    return {
      ok: false,
      error: 'El nombre de usuario debe tener entre 3 y 16 caracteres (letras, números o _).',
    };
  }

  const versionRaw = sanitizeSingleLine(raw.version ?? '', 16);
  if (versionRaw && !/^\d+\.\d+(?:\.\d+)?$/.test(versionRaw)) {
    return {
      ok: false,
      error: 'La versión debe quedar vacía (auto) o usar formato como 1.20.4.',
    };
  }

  const reconnectDelayRaw = Number(raw.reconnectDelaySec ?? 15);
  const reconnectDelaySec = Number.isFinite(reconnectDelayRaw)
    ? Math.min(300, Math.max(5, Math.round(reconnectDelayRaw)))
    : 15;

  const echoTemplate = sanitizeSingleLine(raw.echoTemplate ?? '👋 {username}: {message}', 180);

  const rawCommands = Array.isArray(raw.commands) ? raw.commands : DEFAULT_COMMANDS;
  if (rawCommands.length > MAX_COMMANDS) {
    return { ok: false, error: `Se permiten hasta ${MAX_COMMANDS} comandos.` };
  }

  const commands: BotCommand[] = [];
  const seenTriggers = new Set<string>();
  for (const item of rawCommands) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const trigger = sanitizeSingleLine(obj.trigger, 32);
    const response = sanitizeSingleLine(obj.response, 240);
    if (!trigger || !response) continue;
    const lowerTrigger = trigger.toLowerCase();
    if (seenTriggers.has(lowerTrigger)) continue;
    seenTriggers.add(lowerTrigger);
    commands.push({
      id: sanitizeSingleLine(obj.id, 48) || `cmd-${crypto.randomUUID().slice(0, 8)}`,
      trigger,
      response,
      enabled: Boolean(obj.enabled),
    });
  }

  return {
    ok: true,
    config: {
      host: resolvedHost,
      port: portNum,
      servers,
      username,
      version: versionRaw,
      disableChatSigning: Boolean(raw.disableChatSigning),
      antiAfk: raw.antiAfk === undefined ? true : Boolean(raw.antiAfk),
      autoReconnect: Boolean(raw.autoReconnect),
      reconnectDelaySec,
      echoEnabled: Boolean(raw.echoEnabled),
      echoTemplate,
      commands,
    },
  };
}

function loadPersistedConfig(): BotConfig {
  try {
    if (!CONFIG_FILE.startsWith(DATA_DIR + path.sep)) return structuredClone(DEFAULT_CONFIG);
    if (!fs.existsSync(CONFIG_FILE)) return structuredClone(DEFAULT_CONFIG);
    const rawText = fs.readFileSync(CONFIG_FILE, 'utf-8');
    const parsed = JSON.parse(rawText);
    const result = validateConfigInput(parsed);
    return result.ok ? result.config : structuredClone(DEFAULT_CONFIG);
  } catch {
    return structuredClone(DEFAULT_CONFIG);
  }
}

function savePersistedConfig(config: BotConfig): void {
  try {
    if (!CONFIG_FILE.startsWith(DATA_DIR + path.sep)) return;
    fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.writeFileSync(CONFIG_FILE, JSON.stringify(config, null, 2), 'utf-8');
  } catch (err) {
    console.error('No se pudo guardar data/bot-config.json:', (err as Error).message);
  }
}

function formatTemplate(
  template: string,
  vars: { host: string; port: number; username: string; message: string },
): string {
  return template
    .replaceAll('{host}', vars.host)
    .replaceAll('{port}', String(vars.port))
    .replaceAll('{username}', vars.username)
    .replaceAll('{message}', vars.message)
    .slice(0, 256);
}

function formatKickReason(reason: unknown): string {
  if (typeof reason === 'string') return reason;
  if (reason && typeof reason === 'object') {
    const obj = reason as Record<string, unknown>;
    if (typeof obj.text === 'string' && obj.text.trim()) return obj.text;
    try {
      return JSON.stringify(reason);
    } catch {
      return 'Razón desconocida';
    }
  }
  return 'Desconectado por el servidor';
}

function formatErrorMessage(err: unknown): string {
  const message = err instanceof Error ? err.message : String(err);
  if (message.includes('ECONNREFUSED')) {
    return 'Conexión rechazada. Verifica que el servidor de Minecraft esté encendido y el puerto sea correcto.';
  }
  if (message.includes('ETIMEDOUT') || message.includes('timed out')) {
    return 'Tiempo de espera agotado. El servidor no respondió o la red saliente al puerto TCP está restringida.';
  }
  if (message.includes('ENOTFOUND')) {
    return 'No se encontró el dominio del servidor.';
  }
  return message;
}

class BotManager {
  private bot: Bot | null = null;
  private status: BotStatus = 'offline';
  private connectedAt: string | null = null;
  private lastError: string | null = null;
  private messagesHandled = 0;
  private reconnectAttempt = 0;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private manualStop = false;
  private lastStartAt = 0;
  private config: BotConfig;
  private logs: BotLogEntry[] = [];
  private subscribers = new Set<Response>();

  constructor() {
    this.config = loadPersistedConfig();
    const serverLabel = this.config.host
      ? `${this.config.host}:${this.config.port}`
      : 'sin servidor seleccionado';
    this.addLog(
      'info',
      'INFO',
      `Panel listo. Servidor: ${serverLabel} (${this.config.username}).`,
    );
  }

  getSnapshot(): BotStateSnapshot {
    return {
      status: this.status,
      connectedAt: this.connectedAt,
      lastError: this.lastError,
      messagesHandled: this.messagesHandled,
      reconnectAttempt: this.reconnectAttempt,
      config: structuredClone(this.config),
      logs: this.logs.slice(),
    };
  }

  subscribe(res: Response): void {
    this.subscribers.add(res);
    this.sendEvent(res, 'snapshot', this.getSnapshot());
  }

  unsubscribe(res: Response): void {
    this.subscribers.delete(res);
  }

  private sendEvent(res: Response, event: string, data: unknown): void {
    try {
      res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
    } catch {
      this.subscribers.delete(res);
    }
  }

  private broadcast(event: string, data: unknown): void {
    for (const res of this.subscribers) {
      this.sendEvent(res, event, data);
    }
  }

  private broadcastState(): void {
    this.broadcast('state', {
      status: this.status,
      connectedAt: this.connectedAt,
      lastError: this.lastError,
      messagesHandled: this.messagesHandled,
      reconnectAttempt: this.reconnectAttempt,
      config: this.config,
    });
  }

  private addLog(level: LogLevel, tag: string, message: string): void {
    const entry: BotLogEntry = {
      id: crypto.randomUUID(),
      timestamp: new Date().toISOString(),
      level,
      tag,
      message: message.slice(0, 600),
    };
    this.logs.push(entry);
    if (this.logs.length > MAX_LOGS) {
      this.logs.splice(0, this.logs.length - MAX_LOGS);
    }
    this.broadcast('log', entry);
  }

  clearLogs(): void {
    this.logs = [];
    this.broadcast('logs_cleared', {});
  }

  updateConfig(newConfig: BotConfig): void {
    this.config = structuredClone(newConfig);
    savePersistedConfig(this.config);
    const serverLabel = this.config.host
      ? `${this.config.host}:${this.config.port}`
      : 'sin servidor';
    this.addLog(
      'info',
      'INFO',
      `Configuración actualizada: ${serverLabel} como ${this.config.username}.`,
    );
    this.broadcastState();
  }

  private clearReconnectTimer(): void {
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
  }

  private scheduleReconnect(): void {
    if (this.manualStop || !this.config.autoReconnect) return;
    this.clearReconnectTimer();
    this.reconnectAttempt += 1;
    const delaySec = this.config.reconnectDelaySec;
    this.addLog(
      'info',
      'INFO',
      `Reconexión automática programada en ${delaySec}s (intento ${this.reconnectAttempt}).`,
    );
    this.broadcastState();
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      if (!this.manualStop && this.status !== 'online' && this.status !== 'connecting') {
        void this.start();
      }
    }, delaySec * 1000);
  }

  async start(): Promise<{ ok: true } | { ok: false; error: string }> {
    const now = Date.now();
    if (now - this.lastStartAt < 1000) {
      return { ok: false, error: 'Espera un momento antes de volver a intentar.' };
    }
    if (this.status === 'online' || this.status === 'connecting') {
      return { ok: false, error: 'El bot ya está activo o conectándose.' };
    }

    this.lastStartAt = now;
    this.manualStop = false;
    this.clearReconnectTimer();
    this.lastError = null;
    this.connectedAt = null;
    this.status = 'connecting';
    this.broadcastState();

    const cfg = this.config;
    if (!cfg.host.trim()) {
      const msg = 'Agrega o selecciona un servidor primero (formato: IP:"server.aternos.me" Puerto:"00000").';
      this.status = 'error';
      this.lastError = msg;
      this.addLog('error', 'ERROR', msg);
      this.broadcastState();
      return { ok: false, error: msg };
    }

    this.addLog('info', 'INFO', `Bot activo. Esperando conexión con ${cfg.host}:${cfg.port}...`);

    const hostCheck = validateHostSyntax(cfg.host);
    if (!hostCheck.ok) {
      this.status = 'error';
      this.lastError = hostCheck.error;
      this.addLog('error', 'ERROR', hostCheck.error);
      this.broadcastState();
      return { ok: false, error: hostCheck.error };
    }

    const dnsCheck = await verifyPublicDns(hostCheck.host);
    if (!dnsCheck.ok) {
      this.status = 'error';
      this.lastError = dnsCheck.error;
      this.addLog('error', 'ERROR', dnsCheck.error);
      this.broadcastState();
      return { ok: false, error: dnsCheck.error };
    }

    if (this.manualStop) {
      this.status = 'offline';
      this.broadcastState();
      return { ok: false, error: 'Inicio cancelado.' };
    }

    try {
      const options: Parameters<typeof mineflayer.createBot>[0] = {
        host: hostCheck.host,
        port: cfg.port,
        username: cfg.username,
        disableChatSigning: cfg.disableChatSigning,
      };
      if (cfg.version) {
        options.version = cfg.version;
      }

      const instance = mineflayer.createBot(options);
      this.bot = instance;
      let antiAfkTimer: ReturnType<typeof setInterval> | null = null;
      let antiAfkStep = 0;

      const clearAntiAfk = () => {
        if (antiAfkTimer) {
          clearInterval(antiAfkTimer);
          antiAfkTimer = null;
        }
      };

      instance.on('login', () => {
        if (this.bot !== instance) return;
        this.status = 'online';
        this.connectedAt = new Date().toISOString();
        this.lastError = null;
        this.reconnectAttempt = 0;
        this.addLog('ok', 'OK', `¡Conectado a ${cfg.host}:${cfg.port} como ${cfg.username}!`);
        this.broadcastState();
      });

      instance.on('spawn', () => {
        if (this.bot !== instance) return;
        clearAntiAfk();
        if (!this.config.antiAfk) return;
        antiAfkTimer = setInterval(() => {
          if (this.bot !== instance || !instance.entity) return;
          try {
            antiAfkStep += 1;
            const yawOffset = antiAfkStep % 2 === 0 ? 0.35 : -0.35;
            void instance.look(instance.entity.yaw + yawOffset, 0, true);
            instance.swingArm('right');
            instance.setControlState('jump', true);
            setTimeout(() => {
              if (this.bot === instance) {
                instance.setControlState('jump', false);
              }
            }, 250);
          } catch {
            // ignore anti-afk tick errors while disconnecting
          }
        }, 45000);
      });

      instance.on('error', (err: Error) => {
        if (this.bot !== instance) return;
        const friendly = formatErrorMessage(err);
        this.lastError = friendly;
        this.addLog('error', 'ERROR', friendly);
        if (this.status !== 'online') {
          this.status = 'error';
        }
        this.broadcastState();
      });

      instance.on('kicked', (reason: unknown) => {
        if (this.bot !== instance) return;
        const text = formatKickReason(reason);
        this.lastError = `Expulsado: ${text}`;
        this.addLog('kicked', 'KICKED', text);
        this.broadcastState();
      });

      instance.on('end', () => {
        clearAntiAfk();
        if (this.bot !== instance) return;
        this.bot = null;
        this.connectedAt = null;
        this.status = this.lastError && !this.manualStop ? 'error' : 'offline';
        this.addLog('desc', 'DESC', 'Bot se desconectó.');
        this.broadcastState();
        this.scheduleReconnect();
      });

      instance.on('chat', (username: string, message: string) => {
        if (this.bot !== instance) return;
        if (username === instance.username) return;

        this.messagesHandled += 1;
        this.addLog('chat', 'CHAT', `<${username}> ${message}`);

        const currentCfg = this.config;
        const trimmed = message.trim().toLowerCase();
        const matchedCommand = currentCfg.commands.find(
          (cmd) => cmd.enabled && cmd.trigger.trim().toLowerCase() === trimmed,
        );
        const vars = {
          host: currentCfg.host,
          port: currentCfg.port,
          username,
          message,
        };

        try {
          if (matchedCommand) {
            const reply = formatTemplate(matchedCommand.response, vars);
            instance.chat(reply);
            this.addLog('info', 'BOT', reply);
          } else if (currentCfg.echoEnabled && currentCfg.echoTemplate.trim()) {
            const reply = formatTemplate(currentCfg.echoTemplate, vars);
            instance.chat(reply);
            this.addLog('info', 'BOT', reply);
          }
        } catch (err) {
          this.addLog('error', 'ERROR', `No se pudo responder: ${(err as Error).message}`);
        }

        this.broadcastState();
      });

      return { ok: true };
    } catch (err) {
      const friendly = formatErrorMessage(err);
      this.bot = null;
      this.status = 'error';
      this.lastError = friendly;
      this.addLog('error', 'ERROR', friendly);
      this.broadcastState();
      return { ok: false, error: friendly };
    }
  }

  stop(): void {
    this.manualStop = true;
    this.clearReconnectTimer();
    this.reconnectAttempt = 0;

    if (this.bot) {
      const active = this.bot;
      this.bot = null;
      this.connectedAt = null;
      this.status = 'offline';
      this.lastError = null;
      try {
        active.quit('Apagado desde el panel de control');
      } catch {
        try {
          active.end();
        } catch {
          // ignore cleanup failure
        }
      }
      this.addLog('desc', 'DESC', 'Bot apagado manualmente.');
    } else if (this.status === 'connecting' || this.status === 'error') {
      this.status = 'offline';
      this.lastError = null;
      this.addLog('info', 'INFO', 'Conexión detenida.');
    }
    this.broadcastState();
  }

  async restart(): Promise<{ ok: true } | { ok: false; error: string }> {
    this.stop();
    await new Promise((resolve) => setTimeout(resolve, 1100));
    return this.start();
  }

  sendChat(rawMessage: string): { ok: true } | { ok: false; error: string } {
    if (!this.bot || this.status !== 'online') {
      return { ok: false, error: 'El bot no está conectado.' };
    }
    const clean = sanitizeSingleLine(rawMessage, 256);
    if (!clean) {
      return { ok: false, error: 'Escribe un mensaje antes de enviar.' };
    }
    try {
      this.bot.chat(clean);
      this.addLog('info', 'BOT', clean);
      return { ok: true };
    } catch (err) {
      return { ok: false, error: (err as Error).message };
    }
  }
}

async function createApp() {
  const app = express();
  const manager = new BotManager();

  app.use(express.json({ limit: '100kb' }));

  app.get('/api/bot/status', (_req: Request, res: Response) => {
    res.json(manager.getSnapshot());
  });

  app.get('/api/bot/events', (req: Request, res: Response) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    manager.subscribe(res);

    const heartbeat = setInterval(() => {
      try {
        res.write(': ping\n\n');
      } catch {
        clearInterval(heartbeat);
        manager.unsubscribe(res);
      }
    }, 25000);

    req.on('close', () => {
      clearInterval(heartbeat);
      manager.unsubscribe(res);
    });
  });

  app.put('/api/bot/config', (req: Request, res: Response) => {
    const validated = validateConfigInput(req.body);
    if (!validated.ok) {
      res.status(400).json({ error: validated.error });
      return;
    }
    manager.updateConfig(validated.config);
    res.json({ ok: true, config: validated.config });
  });

  app.post('/api/bot/start', async (_req: Request, res: Response) => {
    const result = await manager.start();
    if (!result.ok) {
      res.status(400).json({ error: result.error, snapshot: manager.getSnapshot() });
      return;
    }
    res.json({ ok: true, snapshot: manager.getSnapshot() });
  });

  app.post('/api/bot/stop', (_req: Request, res: Response) => {
    manager.stop();
    res.json({ ok: true, snapshot: manager.getSnapshot() });
  });

  app.post('/api/bot/restart', async (_req: Request, res: Response) => {
    const result = await manager.restart();
    if (!result.ok) {
      res.status(400).json({ error: result.error, snapshot: manager.getSnapshot() });
      return;
    }
    res.json({ ok: true, snapshot: manager.getSnapshot() });
  });

  app.post('/api/bot/chat', (req: Request, res: Response) => {
    const message = typeof req.body?.message === 'string' ? req.body.message : '';
    const result = manager.sendChat(message);
    if (!result.ok) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.json({ ok: true });
  });

  app.delete('/api/bot/logs', (_req: Request, res: Response) => {
    manager.clearLogs();
    res.json({ ok: true });
  });

  const isProd = process.env.NODE_ENV === 'production';
  if (isProd) {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  const server = app.listen(PORT, '0.0.0.0', () => {
    console.log(`LowedCraft Bot panel running on http://0.0.0.0:${PORT}`);
  });

  const shutdown = () => {
    manager.stop();
    server.close(() => process.exit(0));
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

void createApp();
