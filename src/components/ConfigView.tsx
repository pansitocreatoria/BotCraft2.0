import { RotateCw, Save } from 'lucide-react';
import { type FormEvent, useEffect, useState } from 'react';
import type { BotConfig, BotStatus } from '../types/bot';

interface ConfigViewProps {
  config: BotConfig;
  status: BotStatus;
  onSave: (nextConfig: BotConfig, restartAfter: boolean) => Promise<boolean>;
}

function ToggleRow({
  id,
  title,
  description,
  checked,
  onChange,
}: {
  id: string;
  title: string;
  description: string;
  checked: boolean;
  onChange: (next: boolean) => void;
}) {
  return (
    <div className="flex items-start justify-between gap-4 py-4">
      <div className="min-w-0">
        <label htmlFor={id} className="block text-sm font-medium text-slate-100">
          {title}
        </label>
        <p className="mt-0.5 text-xs text-slate-400">{description}</p>
      </div>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 ${
          checked ? 'bg-emerald-600' : 'bg-[#253040]'
        }`}
      >
        <span
          className={`inline-block h-4 w-4 rounded-full bg-white transition-transform duration-150 ${
            checked ? 'translate-x-6' : 'translate-x-1'
          }`}
        />
      </button>
    </div>
  );
}

export function ConfigView({ config, status, onSave }: ConfigViewProps) {
  const [host, setHost] = useState(config.host);
  const [port, setPort] = useState(String(config.port));
  const [username, setUsername] = useState(config.username);
  const [version, setVersion] = useState(config.version);
  const [disableChatSigning, setDisableChatSigning] = useState(config.disableChatSigning);
  const [antiAfk, setAntiAfk] = useState(config.antiAfk);
  const [autoReconnect, setAutoReconnect] = useState(config.autoReconnect);
  const [reconnectDelaySec, setReconnectDelaySec] = useState(String(config.reconnectDelaySec));
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setHost(config.host);
    setPort(String(config.port));
    setUsername(config.username);
    setVersion(config.version);
    setDisableChatSigning(config.disableChatSigning);
    setAntiAfk(config.antiAfk);
    setAutoReconnect(config.autoReconnect);
    setReconnectDelaySec(String(config.reconnectDelaySec));
  }, [config]);

  const buildNextConfig = (): BotConfig => {
    const trimmedHost = host.trim();
    const parsedPort = Number.parseInt(port, 10) || 25565;
    let nextServers = config.servers;
    if (
      trimmedHost &&
      !nextServers.some(
        (s) => s.host.toLowerCase() === trimmedHost.toLowerCase() && s.port === parsedPort,
      )
    ) {
      nextServers = [
        ...nextServers,
        {
          id: `srv-${Date.now().toString(36)}`,
          host: trimmedHost,
          port: parsedPort,
        },
      ];
    }

    return {
      ...config,
      host: trimmedHost,
      port: parsedPort,
      servers: nextServers,
      username: username.trim(),
      version: version.trim(),
      disableChatSigning,
      antiAfk,
      autoReconnect,
      reconnectDelaySec: Math.min(300, Math.max(5, Number.parseInt(reconnectDelaySec, 10) || 15)),
    };
  };

  const handleSubmit = async (e: FormEvent, restartAfter: boolean) => {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    await onSave(buildNextConfig(), restartAfter);
    setSaving(false);
  };

  const isRunning = status === 'online' || status === 'connecting';

  return (
    <form
      onSubmit={(e) => void handleSubmit(e, false)}
      className="max-w-3xl space-y-6"
      aria-label="Configuración del servidor"
    >
      <div className="rounded-xl border border-[#222C38] bg-[#121820]">
        <div className="border-b border-[#1F2936] px-6 py-4">
          <h1 className="text-lg font-semibold text-slate-100">Configuración de conexión</h1>
          <p className="mt-1 text-sm text-slate-400">
            Define los datos del servidor de Minecraft al que se conectará el bot.
          </p>
        </div>

        <div className="p-6 space-y-5">
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">
            <div className="sm:col-span-2 space-y-1.5">
              <label htmlFor="cfg-host" className="block text-sm font-medium text-slate-200">
                Dirección del servidor (Host)
              </label>
              <input
                id="cfg-host"
                type="text"
                value={host}
                onChange={(e) => setHost(e.target.value)}
                placeholder="server.aternos.me"
                className="w-full rounded-lg border border-[#243040] bg-[#0B0F14] px-3.5 py-2.5 font-mono text-sm text-slate-100 placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="cfg-port" className="block text-sm font-medium text-slate-200">
                Puerto
              </label>
              <input
                id="cfg-port"
                type="number"
                required
                min={1}
                max={65535}
                value={port}
                onChange={(e) => setPort(e.target.value)}
                placeholder="25565"
                className="w-full rounded-lg border border-[#243040] bg-[#0B0F14] px-3.5 py-2.5 font-mono text-sm text-slate-100 tabular-nums placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label htmlFor="cfg-username" className="block text-sm font-medium text-slate-200">
                Nombre de usuario del bot
              </label>
              <input
                id="cfg-username"
                type="text"
                required
                minLength={3}
                maxLength={16}
                pattern="[A-Za-z0-9_]{3,16}"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="BotMinecraft"
                className="w-full rounded-lg border border-[#243040] bg-[#0B0F14] px-3.5 py-2.5 font-mono text-sm text-slate-100 placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none"
              />
              <p className="text-xs text-slate-500">Entre 3 y 16 caracteres (letras, números o _).</p>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="cfg-version" className="block text-sm font-medium text-slate-200">
                Versión de Minecraft
              </label>
              <input
                id="cfg-version"
                type="text"
                value={version}
                onChange={(e) => setVersion(e.target.value)}
                placeholder="Automática (ej: 1.20.4)"
                className="w-full rounded-lg border border-[#243040] bg-[#0B0F14] px-3.5 py-2.5 font-mono text-sm text-slate-100 placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none"
              />
              <p className="text-xs text-slate-500">Déjalo vacío para detección automática.</p>
            </div>
          </div>

          <div className="divide-y divide-[#1F2936] border-t border-[#1F2936] pt-2">
            <ToggleRow
              id="cfg-signing"
              title="Desactivar firma de chat (disableChatSigning)"
              description="Recomendado para servidores sin verificación de firmas o compatibilidad con Aternos."
              checked={disableChatSigning}
              onChange={setDisableChatSigning}
            />

            <ToggleRow
              id="cfg-antiafk"
              title="Anti-AFK (movimiento suave cada 45 s)"
              description="Gira la cámara, mueve el brazo y da un salto breve para evitar que Minecraft expulse al bot por inactividad."
              checked={antiAfk}
              onChange={setAntiAfk}
            />

            <ToggleRow
              id="cfg-reconnect"
              title="Reconexión automática"
              description="Vuelve a intentar conectarse si el bot pierde la conexión o se desconecta inesperadamente."
              checked={autoReconnect}
              onChange={setAutoReconnect}
            />

            {autoReconnect && (
              <div className="py-4 flex items-center justify-between gap-4">
                <div>
                  <label
                    htmlFor="cfg-delay"
                    className="block text-sm font-medium text-slate-200"
                  >
                    Intervalo de reconexión (segundos)
                  </label>
                  <p className="mt-0.5 text-xs text-slate-400">
                    Tiempo de espera entre intentos (entre 5 y 300 segundos).
                  </p>
                </div>
                <input
                  id="cfg-delay"
                  type="number"
                  min={5}
                  max={300}
                  value={reconnectDelaySec}
                  onChange={(e) => setReconnectDelaySec(e.target.value)}
                  className="w-24 rounded-lg border border-[#243040] bg-[#0B0F14] px-3 py-2 font-mono text-sm text-slate-100 text-right tabular-nums focus:border-emerald-500 focus:outline-none"
                />
              </div>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#1F2936] bg-[#0F151D] px-6 py-4 rounded-b-xl">
          <p className="text-xs text-slate-400">
            {isRunning
              ? 'El bot está activo. Guarda y reinicia para aplicar cambios de conexión.'
              : 'Los cambios se guardan automáticamente en el panel.'}
          </p>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-500 transition-colors disabled:opacity-60 whitespace-nowrap"
            >
              <Save className="h-4 w-4" />
              <span>{saving ? 'Guardando...' : 'Guardar configuración'}</span>
            </button>

            {isRunning && (
              <button
                type="button"
                disabled={saving}
                onClick={(e) => void handleSubmit(e, true)}
                className="inline-flex items-center gap-2 rounded-lg border border-[#2A3646] bg-[#18202B] px-4 py-2 text-sm font-medium text-slate-200 hover:bg-[#1F2A38] hover:text-white transition-colors disabled:opacity-60 whitespace-nowrap"
              >
                <RotateCw className="h-4 w-4" />
                <span>Guardar y reiniciar</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </form>
  );
}
