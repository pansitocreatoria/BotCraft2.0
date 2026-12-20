export type BotStatus = 'offline' | 'connecting' | 'online' | 'error';

export type LogLevel = 'ok' | 'info' | 'chat' | 'warn' | 'error' | 'kicked' | 'desc';

export interface BotCommand {
  id: string;
  trigger: string;
  response: string;
  enabled: boolean;
}

export interface BotConfig {
  host: string;
  port: number;
  username: string;
  version: string;
  disableChatSigning: boolean;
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
  host: 'LowedCraft.aternos.me',
  port: 37025,
  username: 'BotLowedCraft',
  version: '',
  disableChatSigning: true,
  autoReconnect: false,
  reconnectDelaySec: 15,
  echoEnabled: true,
  echoTemplate: '👋 {username}: {message}',
  commands: DEFAULT_COMMANDS,
};
