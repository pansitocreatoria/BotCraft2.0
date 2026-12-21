import { Plus, Server, Trash2 } from 'lucide-react';
import { type FormEvent, useState } from 'react';
import type { BotConfig, BotStatus, SavedServer } from '../types/bot';
import { formatServerLabel, parseServerInput } from '../utils/serverParser';

interface ServerManagerProps {
  config: BotConfig;
  status: BotStatus;
  onSaveConfig: (nextConfig: BotConfig, restartAfter: boolean) => Promise<boolean>;
}

export function ServerManager({ config, status, onSaveConfig }: ServerManagerProps) {
  const [input, setInput] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const isRunning = status === 'online' || status === 'connecting';

  const handleAddServer = async (e: FormEvent) => {
    e.preventDefault();
    if (saving) return;

    const parsed = parseServerInput(input);
    if (!parsed.ok) {
      setErrorMsg(parsed.error);
      return;
    }

    setErrorMsg(null);
    setSaving(true);

    const existing = config.servers.find(
      (srv) =>
        srv.host.toLowerCase() === parsed.host.toLowerCase() && srv.port === parsed.port,
    );

    const nextServers: SavedServer[] = existing
      ? config.servers
      : [
          ...config.servers,
          {
            id: `srv-${Date.now().toString(36)}`,
            host: parsed.host,
            port: parsed.port,
          },
        ];

    const nextConfig: BotConfig = {
      ...config,
      servers: nextServers,
      // Only switch active host/port automatically when bot is stopped.
      ...(isRunning ? {} : { host: parsed.host, port: parsed.port }),
    };

    const ok = await onSaveConfig(nextConfig, false);
    setSaving(false);
    if (ok) {
      setInput('');
    }
  };

  const handleSelectServer = async (srv: SavedServer) => {
    if (isRunning || saving) return;
    setSaving(true);
    await onSaveConfig(
      {
        ...config,
        host: srv.host,
        port: srv.port,
      },
      false,
    );
    setSaving(false);
  };

  const handleDeleteServer = async (srv: SavedServer) => {
    if (saving) return;
    const isActive =
      srv.host.toLowerCase() === config.host.toLowerCase() && srv.port === config.port;
    if (isActive && isRunning) return;

    setSaving(true);
    const remaining = config.servers.filter((item) => item.id !== srv.id);
    const nextActive = isActive ? remaining[0] : undefined;

    await onSaveConfig(
      {
        ...config,
        servers: remaining,
        ...(isActive
          ? {
              host: nextActive ? nextActive.host : '',
              port: nextActive ? nextActive.port : 25565,
            }
          : {}),
      },
      false,
    );
    setSaving(false);
  };

  return (
    <section
      aria-label="Servidores guardados"
      className="rounded-xl border border-[#222C38] bg-[#121820] overflow-hidden"
    >
      <div className="flex flex-col gap-1 border-b border-[#1F2936] px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-[15px] font-semibold text-slate-100">
            Servidores (IP y Puerto)
          </h2>
          <p className="mt-0.5 text-xs text-slate-400">
            Formato requerido:{' '}
            <span className="font-mono text-slate-300">
              IP:&quot;server.aternos.me&quot; Puerto:&quot;00000&quot;
            </span>
          </p>
        </div>

        {isRunning && (
          <span className="text-xs text-amber-400">
            Apaga el bot para cambiar de servidor
          </span>
        )}
      </div>

      <form onSubmit={(e) => void handleAddServer(e)} className="px-6 py-4 space-y-2">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <input
            type="text"
            value={input}
            onChange={(e) => {
              setInput(e.target.value);
              if (errorMsg) setErrorMsg(null);
            }}
            placeholder='IP:"server.aternos.me" Puerto:"00000"'
            aria-label='Agregar servidor con formato IP:"server.aternos.me" Puerto:"00000"'
            className="min-w-0 flex-1 rounded-lg border border-[#243040] bg-[#0B0F14] px-3.5 py-2.5 font-mono text-sm text-slate-100 placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none"
          />
          <button
            type="submit"
            disabled={saving || !input.trim()}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white whitespace-nowrap shrink-0 hover:bg-emerald-500 transition-colors disabled:opacity-45 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
          >
            <Plus className="h-4 w-4 shrink-0" />
            <span>{saving ? 'Guardando...' : 'Agregar servidor'}</span>
          </button>
        </div>

        {errorMsg && <p className="text-xs text-red-400">{errorMsg}</p>}
      </form>

      <div className="border-t border-[#1F2936] divide-y divide-[#1F2936]">
        {config.servers.length === 0 ? (
          <div className="px-6 py-6 text-center">
            <p className="text-sm font-medium text-slate-300">
              No hay servidores guardados todavía
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Pega arriba una IP y puerto con el formato{' '}
              <span className="font-mono text-slate-400">
                IP:&quot;server.aternos.me&quot; Puerto:&quot;00000&quot;
              </span>{' '}
              para empezar.
            </p>
          </div>
        ) : (
          config.servers.map((srv) => {
            const isActive =
              srv.host.toLowerCase() === config.host.toLowerCase() &&
              srv.port === config.port;

            return (
              <div
                key={srv.id}
                className="flex flex-col gap-3 px-6 py-3.5 sm:flex-row sm:items-center sm:justify-between hover:bg-[#151C26]/70 transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <Server
                    className={`h-4 w-4 shrink-0 ${
                      isActive ? 'text-emerald-400' : 'text-slate-500'
                    }`}
                  />
                  <div className="min-w-0">
                    <div className="font-mono text-sm font-medium text-slate-100 truncate tabular-nums">
                      {srv.host}:{srv.port}
                    </div>
                    <div className="font-mono text-[11px] text-slate-500 truncate tabular-nums">
                      {formatServerLabel(srv.host, srv.port)}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-3 shrink-0 self-end sm:self-center">
                  {isActive ? (
                    <span className="text-xs font-semibold text-emerald-400 whitespace-nowrap">
                      Seleccionado
                    </span>
                  ) : (
                    <button
                      type="button"
                      disabled={isRunning || saving}
                      onClick={() => void handleSelectServer(srv)}
                      className="rounded-lg border border-[#2A3646] bg-[#18202B] px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-[#1F2A38] hover:text-white transition-colors disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap"
                    >
                      Usar servidor
                    </button>
                  )}

                  <button
                    type="button"
                    disabled={saving || (isActive && isRunning)}
                    onClick={() => void handleDeleteServer(srv)}
                    aria-label={`Eliminar servidor ${srv.host}:${srv.port}`}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-red-500/10 hover:text-red-400 transition-colors disabled:opacity-35 disabled:cursor-not-allowed"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </section>
  );
}
