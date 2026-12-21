export type BotStatus = 'offline' | 'connecting' | 'online' | 'error';

export type LogLevel = 'ok' | 'info' | 'chat' | 'warn' | 'error' | 'kicked' | 'desc';

export interface BotCommand {
  id: string;
  trigger: string;
  response: string;
  enabled: boolean;
}

export interface SavedServer {
  id: string;
  host: string;
  port: number;
}

export interface BotConfig {
  host: string;
  port: number;
  servers: SavedServer[];
  username: string;
  version: string;
  disableChatSigning: boolean;
  antiAfk: boolean;
  autoReconnect: boolean;
  reconnectDelaySec: number;
  echoEnabled: boolean;
  echoTemplate: string;
  commands: BotCommand[];
}

export interface BotLogEntry {
  id: string;
  timestamp: string;
  level: LogLevel;
  tag: string;
  message: string;
}

export interface BotStateSnapshot {
  status: BotStatus;
  connectedAt: string | null;
  lastError: string | null;
  messagesHandled: number;
  reconnectAttempt: number;
  config: BotConfig;
  logs: BotLogEntry[];
}

export const DEFAULT_COMMANDS: BotCommand[] = [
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

export const DEFAULT_BOT_CONFIG: BotConfig = {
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
