import { Plus, RotateCcw, Save, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { type BotCommand, type BotConfig, DEFAULT_COMMANDS } from '../types/bot';

interface CommandsViewProps {
  config: BotConfig;
  onSave: (nextConfig: BotConfig, restartAfter: boolean) => Promise<boolean>;
}

const VARIABLES = ['{host}', '{port}', '{username}', '{message}'];

export function CommandsView({ config, onSave }: CommandsViewProps) {
  const [commands, setCommands] = useState<BotCommand[]>(config.commands);
  const [echoEnabled, setEchoEnabled] = useState(config.echoEnabled);
  const [echoTemplate, setEchoTemplate] = useState(config.echoTemplate);
  const [newTrigger, setNewTrigger] = useState('');
  const [newResponse, setNewResponse] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setCommands(config.commands);
    setEchoEnabled(config.echoEnabled);
    setEchoTemplate(config.echoTemplate);
  }, [config]);

  const handleAddCommand = () => {
    const trigger = newTrigger.trim();
    const response = newResponse.trim();
    if (!trigger || !response) return;
    if (commands.some((c) => c.trigger.trim().toLowerCase() === trigger.toLowerCase())) {
      return;
    }
    const next: BotCommand = {
      id: `cmd-${Date.now().toString(36)}`,
      trigger,
      response,
      enabled: true,
    };
    setCommands((prev) => [...prev, next]);
    setNewTrigger('');
    setNewResponse('');
  };

  const handleUpdateCommand = (id: string, patch: Partial<BotCommand>) => {
    setCommands((prev) => prev.map((cmd) => (cmd.id === id ? { ...cmd, ...patch } : cmd)));
  };

  const handleDeleteCommand = (id: string) => {
    setCommands((prev) => prev.filter((cmd) => cmd.id !== id));
  };

  const handleRestoreDefaults = () => {
    setCommands(DEFAULT_COMMANDS.map((c) => ({ ...c })));
    setEchoEnabled(true);
    setEchoTemplate('👋 {username}: {message}');
  };

  const handleSave = async () => {
    if (saving) return;
    setSaving(true);
    await onSave(
      {
        ...config,
        commands,
        echoEnabled,
        echoTemplate,
      },
      false,
    );
    setSaving(false);
  };

  return (
    <div className="max-w-4xl space-y-6">
      <section className="rounded-xl border border-[#222C38] bg-[#121820] overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-[#1F2936] px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-lg font-semibold text-slate-100">Comandos automáticos</h1>
            <p className="mt-1 text-sm text-slate-400">
              Variables disponibles:{' '}
              <span className="font-mono text-xs text-slate-300">
                {VARIABLES.join(' · ')}
              </span>
            </p>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={handleRestoreDefaults}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#2A3646] bg-[#18202B] px-3 py-2 text-xs font-medium text-slate-300 hover:bg-[#1F2A38] hover:text-white transition-colors whitespace-nowrap"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Restaurar</span>
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSave()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500 transition-colors disabled:opacity-60 whitespace-nowrap"
            >
              <Save className="h-3.5 w-3.5" />
              <span>{saving ? 'Guardando...' : 'Guardar cambios'}</span>
            </button>
          </div>
        </div>

        <div className="divide-y divide-[#1F2936]">
          {commands.length === 0 ? (
            <div className="px-6 py-10 text-center">
              <p className="text-sm font-medium text-slate-300">No hay comandos configurados</p>
              <p className="mt-1 text-xs text-slate-500">
                Agrega un comando debajo o restaura los comandos originales del script.
              </p>
            </div>
          ) : (
            commands.map((cmd) => (
              <div
                key={cmd.id}
                className="flex flex-col gap-3 px-6 py-4 sm:flex-row sm:items-center"
              >
                <div className="flex items-center gap-3 sm:w-40 shrink-0">
                  <button
                    type="button"
                    role="switch"
                    aria-checked={cmd.enabled}
                    aria-label={`Activar comando ${cmd.trigger}`}
                    onClick={() => handleUpdateCommand(cmd.id, { enabled: !cmd.enabled })}
                    className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
                      cmd.enabled ? 'bg-emerald-600' : 'bg-[#253040]'
                    }`}
                  >
                    <span
                      className={`inline-block h-3.5 w-3.5 rounded-full bg-white transition-transform ${
                        cmd.enabled ? 'translate-x-[18px]' : 'translate-x-0.5'
                      }`}
                    />
                  </button>

                  <input
                    type="text"
                    value={cmd.trigger}
                    maxLength={32}
                    onChange={(e) => handleUpdateCommand(cmd.id, { trigger: e.target.value })}
                    aria-label="Activador del comando"
                    className="w-full min-w-0 rounded-lg border border-[#243040] bg-[#0B0F14] px-2.5 py-1.5 font-mono text-xs text-emerald-300 focus:border-emerald-500 focus:outline-none"
                  />
                </div>

                <input
                  type="text"
                  value={cmd.response}
                  maxLength={240}
                  onChange={(e) => handleUpdateCommand(cmd.id, { response: e.target.value })}
                  aria-label={`Respuesta para ${cmd.trigger}`}
                  className="min-w-0 flex-1 rounded-lg border border-[#243040] bg-[#0B0F14] px-3 py-1.5 text-sm text-slate-100 focus:border-emerald-500 focus:outline-none"
                />

                <button
                  type="button"
                  onClick={() => handleDeleteCommand(cmd.id)}
                  aria-label={`Eliminar comando ${cmd.trigger}`}
                  className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-500 hover:bg-red-500/10 hover:text-red-400 transition-colors self-end sm:self-center"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))
          )}
        </div>

        <div className="border-t border-[#1F2936] bg-[#0F151D] px-6 py-4">
          <p className="mb-3 text-xs font-medium text-slate-400">Agregar nuevo comando</p>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <input
              type="text"
              value={newTrigger}
              maxLength={32}
              onChange={(e) => setNewTrigger(e.target.value)}
              placeholder="!discord"
              aria-label="Nuevo comando"
              className="sm:w-40 rounded-lg border border-[#243040] bg-[#0B0F14] px-3 py-2 font-mono text-sm text-slate-100 placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none"
            />
            <input
              type="text"
              value={newResponse}
              maxLength={240}
              onChange={(e) => setNewResponse(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddCommand();
                }
              }}
              placeholder="Respuesta que enviará el bot..."
              aria-label="Respuesta del nuevo comando"
              className="min-w-0 flex-1 rounded-lg border border-[#243040] bg-[#0B0F14] px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none"
            />
            <button
              type="button"
              disabled={!newTrigger.trim() || !newResponse.trim()}
              onClick={handleAddCommand}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#2A3646] bg-[#18202B] px-4 py-2 text-sm font-medium text-slate-100 hover:bg-[#1F2A38] transition-colors disabled:opacity-40 whitespace-nowrap"
            >
              <Plus className="h-4 w-4" />
              <span>Agregar</span>
            </button>
          </div>
        </div>
      </section>

      <section className="rounded-xl border border-[#222C38] bg-[#121820] p-6 space-y-4">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-[15px] font-semibold text-slate-100">
              Respuesta automática general (Eco)
            </h2>
            <p className="mt-1 text-sm text-slate-400">
              Cuando un jugador escribe un mensaje que no es un comando, el bot responde con esta
              plantilla (igual que en tu script original).
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={echoEnabled}
            aria-label="Activar eco automático"
            onClick={() => setEchoEnabled((v) => !v)}
            className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
              echoEnabled ? 'bg-emerald-600' : 'bg-[#253040]'
            }`}
          >
            <span
              className={`inline-block h-4 w-4 rounded-full bg-white transition-transform ${
                echoEnabled ? 'translate-x-6' : 'translate-x-1'
              }`}
            />
          </button>
        </div>

        <div className="space-y-2">
          <input
            type="text"
            value={echoTemplate}
            maxLength={180}
            disabled={!echoEnabled}
            onChange={(e) => setEchoTemplate(e.target.value)}
            aria-label="Plantilla de respuesta general"
            className="w-full rounded-lg border border-[#243040] bg-[#0B0F14] px-3.5 py-2.5 text-sm text-slate-100 focus:border-emerald-500 focus:outline-none disabled:opacity-50"
          />
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs text-slate-500">Insertar variable:</span>
            {VARIABLES.map((token) => (
              <button
                key={token}
                type="button"
                disabled={!echoEnabled}
                onClick={() => setEchoTemplate((prev) => `${prev}${prev ? ' ' : ''}${token}`)}
                className="rounded-md border border-[#243040] bg-[#0D1219] px-2 py-1 font-mono text-[11px] text-slate-300 hover:border-emerald-500/50 hover:text-emerald-300 transition-colors disabled:opacity-40"
              >
                {token}
              </button>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
