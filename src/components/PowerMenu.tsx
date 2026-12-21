import { Power, RotateCw } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { BotConfig, BotStatus } from '../types/bot';
import { BotAvatar } from './Sidebar';

interface PowerMenuProps {
  status: BotStatus;
  connectedAt: string | null;
  lastError: string | null;
  messagesHandled: number;
  reconnectAttempt: number;
  config: BotConfig;
  busy: boolean;
  onStart: () => void;
  onStop: () => void;
  onRestart: () => void;
}

const STATUS_META: Record<
  BotStatus,
  { label: string; subtitle: string; textClass: string; switchBg: string }
> = {
  online: {
    label: 'En línea',
    subtitle: 'El bot está conectado y respondiendo en el chat del servidor.',
    textClass: 'text-emerald-400',
    switchBg: 'bg-emerald-600',
  },
  connecting: {
    label: 'Conectando',
    subtitle: 'Intentando establecer conexión TCP con el servidor de Minecraft.',
    textClass: 'text-amber-400',
    switchBg: 'bg-amber-600',
  },
  error: {
    label: 'Error de conexión',
    subtitle: 'No se pudo mantener la conexión con el servidor.',
    textClass: 'text-red-400',
    switchBg: 'bg-[#253040]',
  },
  offline: {
    label: 'Desconectado',
    subtitle: 'Pulsa el interruptor o el botón para encender el bot.',
    textClass: 'text-slate-300',
    switchBg: 'bg-[#253040]',
  },
};

function formatUptime(connectedAt: string | null, nowMs: number): string {
  if (!connectedAt) return '00:00:00';
  const start = Date.parse(connectedAt);
  if (Number.isNaN(start)) return '00:00:00';
  const totalSec = Math.max(0, Math.floor((nowMs - start) / 1000));
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  return [hrs, mins, secs].map((n) => String(n).padStart(2, '0')).join(':');
}

export function PowerMenu({
  status,
  connectedAt,
  lastError,
  messagesHandled,
  reconnectAttempt,
  config,
  busy,
  onStart,
  onStop,
  onRestart,
}: PowerMenuProps) {
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    if (status !== 'online' || !connectedAt) return;
    const timer = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [status, connectedAt]);

  const isRunning = status === 'online' || status === 'connecting';
  const meta = STATUS_META[status];
  const activeCommandsCount = config.commands.filter((cmd) => cmd.enabled).length;

  const handleToggle = () => {
    if (busy) return;
    if (isRunning) {
      onStop();
    } else {
      onStart();
    }
  };

  return (
    <section
      aria-label="Menú de encendido y apagado"
      className="rounded-xl border border-[#222C38] bg-[#121820] overflow-hidden"
    >
      <div className="p-6 flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
        <div className="flex items-start gap-4 min-w-0">
          <BotAvatar size="lg" />
          <div className="min-w-0 space-y-1.5">
            <div className="flex items-center gap-2.5">
              {status === 'online' && (
                <span
                  className="h-2.5 w-2.5 rounded-full bg-emerald-500 shrink-0"
                  aria-hidden="true"
                />
              )}
              {status === 'connecting' && (
                <span
                  className="h-2.5 w-2.5 rounded-full bg-amber-500 animate-pulse shrink-0"
                  aria-hidden="true"
                />
              )}
              <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-slate-100 leading-tight">
                {meta.label}
              </h1>
            </div>

            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-400">
              <span className="font-mono text-slate-300 tabular-nums">
                {config.host ? `${config.host}:${config.port}` : 'Sin servidor seleccionado'}
              </span>
              <span aria-hidden="true">·</span>
              <span>{config.username}</span>
              <span aria-hidden="true">·</span>
              <span>
                {config.disableChatSigning ? 'Firma desactivada' : 'Firma activa'}
              </span>
              {config.version && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">v{config.version}</span>
                </>
              )}
            </div>

            <p className="text-sm text-slate-400 max-w-xl">
              {lastError && status === 'error' ? lastError : meta.subtitle}
              {reconnectAttempt > 0 && status !== 'online' && (
                <span className="ml-1.5 text-amber-400 tabular-nums">
                  (Reintento {reconnectAttempt})
                </span>
              )}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <div className="flex items-center gap-3 pr-2">
            <span className="text-sm font-medium text-slate-300 whitespace-nowrap">
              {isRunning ? 'Encendido' : 'Apagado'}
            </span>
            <button
              type="button"
              role="switch"
              aria-checked={isRunning}
              aria-label={isRunning ? 'Apagar bot' : 'Encender bot'}
              aria-disabled={busy}
              disabled={busy}
              onClick={handleToggle}
              className={`relative inline-flex h-8 w-14 shrink-0 items-center rounded-full border border-transparent transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:ring-offset-2 focus-visible:ring-offset-[#121820] disabled:opacity-60 ${meta.switchBg}`}
            >
              <span
                className={`inline-block h-6 w-6 rounded-full bg-white shadow-sm transition-transform duration-200 ${
                  isRunning ? 'translate-x-7' : 'translate-x-1'
                }`}
              />
            </button>
          </div>

          <button
            type="button"
            disabled={busy}
            onClick={handleToggle}
            className={`inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold whitespace-nowrap shrink-0 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-[#121820] disabled:opacity-60 ${
              isRunning
                ? 'bg-red-600 text-white hover:bg-red-500 focus-visible:ring-red-500'
                : 'bg-emerald-600 text-white hover:bg-emerald-500 focus-visible:ring-emerald-500'
            }`}
          >
            <Power className="h-4 w-4 shrink-0" />
            <span>{isRunning ? 'Apagar bot' : 'Encender bot'}</span>
          </button>

          <button
            type="button"
            disabled={busy || !isRunning}
            onClick={onRestart}
            className="inline-flex items-center justify-center gap-2 rounded-lg border border-[#2A3646] bg-[#18202B] px-3.5 py-2.5 text-sm font-medium text-slate-200 whitespace-nowrap shrink-0 hover:bg-[#1F2A38] hover:text-white transition-colors duration-150 disabled:opacity-45 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
          >
            <RotateCw className={`h-4 w-4 shrink-0 ${busy ? 'animate-spin' : ''}`} />
            <span>Reiniciar</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 border-t border-[#1F2936] divide-y lg:divide-y-0 lg:divide-x divide-[#1F2936] bg-[#0F151D]">
        <div className="px-6 py-4">
          <div className="text-xs text-slate-500">Estado</div>
          <div className={`mt-1 text-sm font-semibold ${meta.textClass}`}>{meta.label}</div>
        </div>
        <div className="px-6 py-4 border-l border-[#1F2936] lg:border-l-0">
          <div className="text-xs text-slate-500">Tiempo activo</div>
          <div className="mt-1 font-mono text-sm font-semibold text-slate-100 tabular-nums">
            {formatUptime(connectedAt, nowMs)}
          </div>
        </div>
        <div className="px-6 py-4">
          <div className="text-xs text-slate-500">Mensajes recibidos</div>
          <div className="mt-1 font-mono text-sm font-semibold text-slate-100 tabular-nums">
            {messagesHandled}
          </div>
        </div>
        <div className="px-6 py-4 border-l border-[#1F2936] lg:border-l-0">
          <div className="text-xs text-slate-500">Comandos activos</div>
          <div className="mt-1 font-mono text-sm font-semibold text-slate-100 tabular-nums">
            {activeCommandsCount} / {config.commands.length}
          </div>
        </div>
      </div>
    </section>
  );
}
