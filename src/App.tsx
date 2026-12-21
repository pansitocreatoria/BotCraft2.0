import { Power } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { CommandsView } from './components/CommandsView';
import { ConfigView } from './components/ConfigView';
import { ConsolePanel } from './components/ConsolePanel';
import { PowerMenu } from './components/PowerMenu';
import { ScriptExportView } from './components/ScriptExportView';
import { ServerManager } from './components/ServerManager';
import { MobileMenuButton, type NavSection, Sidebar } from './components/Sidebar';
import {
  type BotConfig,
  type BotLogEntry,
  type BotStateSnapshot,
  type BotStatus,
  DEFAULT_BOT_CONFIG,
} from './types/bot';

const SECTION_TITLES: Record<NavSection, string> = {
  panel: 'Panel',
  config: 'Configuración',
  commands: 'Comandos',
  export: 'Exportar script',
};

interface Toast {
  id: number;
  tone: 'success' | 'error';
  message: string;
}

export default function App() {
  const [activeSection, setActiveSection] = useState<NavSection>('panel');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [status, setStatus] = useState<BotStatus>('offline');
  const [connectedAt, setConnectedAt] = useState<string | null>(null);
  const [lastError, setLastError] = useState<string | null>(null);
  const [messagesHandled, setMessagesHandled] = useState(0);
  const [reconnectAttempt, setReconnectAttempt] = useState(0);
  const [config, setConfig] = useState<BotConfig>(DEFAULT_BOT_CONFIG);
  const [logs, setLogs] = useState<BotLogEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<Toast | null>(null);

  const showToast = useCallback((tone: 'success' | 'error', message: string) => {
    const id = Date.now();
    setToast({ id, tone, message });
    window.setTimeout(() => {
      setToast((current) => (current?.id === id ? null : current));
    }, 3600);
  }, []);

  const applySnapshot = useCallback((snap: BotStateSnapshot) => {
    setStatus(snap.status);
    setConnectedAt(snap.connectedAt);
    setLastError(snap.lastError);
    setMessagesHandled(snap.messagesHandled);
    setReconnectAttempt(snap.reconnectAttempt);
    setConfig(snap.config);
    setLogs(snap.logs);
    setLoading(false);
  }, []);

  useEffect(() => {
    let active = true;

    fetch('/api/bot/status')
      .then((res) => res.json())
      .then((data: BotStateSnapshot) => {
        if (active && data && data.config) {
          applySnapshot(data);
        }
      })
      .catch(() => {
        if (active) setLoading(false);
      });

    const source = new EventSource('/api/bot/events');

    source.addEventListener('snapshot', (event) => {
      if (!active) return;
      try {
        const data = JSON.parse((event as MessageEvent).data) as BotStateSnapshot;
        applySnapshot(data);
      } catch {
        // ignore malformed event
      }
    });

    source.addEventListener('state', (event) => {
      if (!active) return;
      try {
        const data = JSON.parse((event as MessageEvent).data) as Omit<BotStateSnapshot, 'logs'>;
        setStatus(data.status);
        setConnectedAt(data.connectedAt);
        setLastError(data.lastError);
        setMessagesHandled(data.messagesHandled);
        setReconnectAttempt(data.reconnectAttempt);
        setConfig(data.config);
      } catch {
        // ignore malformed event
      }
    });

    source.addEventListener('log', (event) => {
      if (!active) return;
      try {
        const entry = JSON.parse((event as MessageEvent).data) as BotLogEntry;
        setLogs((prev) => {
          if (prev.some((item) => item.id === entry.id)) return prev;
          const next = [...prev, entry];
          return next.length > 300 ? next.slice(next.length - 300) : next;
        });
      } catch {
        // ignore malformed event
      }
    });

    source.addEventListener('logs_cleared', () => {
      if (!active) return;
      setLogs([]);
    });

    return () => {
      active = false;
      source.close();
    };
  }, [applySnapshot]);

  const handleStart = async () => {
    setBusy(true);
    try {
      const res = await fetch('/api/bot/start', { method: 'POST' });
      const data = (await res.json()) as { ok?: boolean; error?: string; snapshot?: BotStateSnapshot };
      if (data.snapshot) applySnapshot(data.snapshot);
      if (!res.ok) {
        showToast('error', data.error || 'No se pudo encender el bot.');
      }
    } catch {
      showToast('error', 'No se pudo conectar con el servidor del panel.');
    } finally {
      setBusy(false);
    }
  };

  const handleStop = async () => {
    setBusy(true);
    try {
      const res = await fetch('/api/bot/stop', { method: 'POST' });
      const data = (await res.json()) as { snapshot?: BotStateSnapshot };
      if (data.snapshot) applySnapshot(data.snapshot);
    } catch {
      showToast('error', 'No se pudo apagar el bot.');
    } finally {
      setBusy(false);
    }
  };

  const handleRestart = async () => {
    setBusy(true);
    try {
      const res = await fetch('/api/bot/restart', { method: 'POST' });
      const data = (await res.json()) as { error?: string; snapshot?: BotStateSnapshot };
      if (data.snapshot) applySnapshot(data.snapshot);
      if (!res.ok) {
        showToast('error', data.error || 'No se pudo reiniciar el bot.');
      }
    } catch {
      showToast('error', 'No se pudo reiniciar el bot.');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveConfig = async (
    nextConfig: BotConfig,
    restartAfter: boolean,
  ): Promise<boolean> => {
    try {
      const res = await fetch('/api/bot/config', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(nextConfig),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string; config?: BotConfig };
      if (!res.ok || !data.config) {
        showToast('error', data.error || 'No se pudo guardar la configuración.');
        return false;
      }
      setConfig(data.config);
      if (restartAfter) {
        showToast('success', 'Configuración guardada. Reiniciando bot...');
        await handleRestart();
      } else {
        showToast('success', 'Configuración guardada.');
      }
      return true;
    } catch {
      showToast('error', 'Error de red al guardar la configuración.');
      return false;
    }
  };

  const handleSendChat = async (message: string): Promise<boolean> => {
    try {
      const res = await fetch('/api/bot/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        showToast('error', data.error || 'No se pudo enviar el mensaje.');
        return false;
      }
      return true;
    } catch {
      showToast('error', 'Error al enviar el mensaje.');
      return false;
    }
  };

  const handleClearLogs = async () => {
    try {
      await fetch('/api/bot/logs', { method: 'DELETE' });
      setLogs([]);
    } catch {
      showToast('error', 'No se pudo limpiar la consola.');
    }
  };

  const isRunning = status === 'online' || status === 'connecting';

  return (
    <div className="min-h-screen bg-[#0B0F14] text-slate-100">
      <Sidebar
        activeSection={activeSection}
        onSelectSection={setActiveSection}
        status={status}
        username={config.username}
        host={config.host}
        port={config.port}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="lg:pl-60 flex min-h-screen flex-col">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-[#1F2936] bg-[#0B0F14]/95 px-4 sm:px-8 backdrop-blur-sm">
          <div className="flex items-center gap-3 min-w-0">
            <MobileMenuButton onClick={() => setMobileMenuOpen(true)} />
            <div className="flex items-center gap-2 text-sm min-w-0 whitespace-nowrap">
              <span className="text-slate-500">{SECTION_TITLES[activeSection]}</span>
              <span className="text-slate-600" aria-hidden="true">
                /
              </span>
              <span className="font-semibold text-slate-100 truncate">{config.username}</span>
            </div>
          </div>

          <button
            type="button"
            disabled={busy || loading}
            onClick={() => void (isRunning ? handleStop() : handleStart())}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 transition-colors duration-150 disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 ${
              isRunning
                ? 'bg-red-600 text-white hover:bg-red-500 focus-visible:ring-red-500'
                : 'bg-emerald-600 text-white hover:bg-emerald-500 focus-visible:ring-emerald-500'
            }`}
          >
            <Power className="h-4 w-4 shrink-0" />
            <span>{isRunning ? 'Apagar bot' : 'Encender bot'}</span>
          </button>
        </header>

        <main className="flex-1 px-4 py-6 sm:px-8 sm:py-8">
          <div className="mx-auto max-w-6xl space-y-6">
            {loading ? (
              <div className="space-y-6" aria-label="Cargando panel">
                <div className="h-40 rounded-xl border border-[#1F2936] bg-[#121820] animate-pulse" />
                <div className="h-96 rounded-xl border border-[#1F2936] bg-[#121820] animate-pulse" />
              </div>
            ) : activeSection === 'panel' ? (
              <>
                <PowerMenu
                  status={status}
                  connectedAt={connectedAt}
                  lastError={lastError}
                  messagesHandled={messagesHandled}
                  reconnectAttempt={reconnectAttempt}
                  config={config}
                  busy={busy}
                  onStart={() => void handleStart()}
                  onStop={() => void handleStop()}
                  onRestart={() => void handleRestart()}
                />
                <ServerManager
                  config={config}
                  status={status}
                  onSaveConfig={handleSaveConfig}
                />
                <ConsolePanel
                  logs={logs}
                  status={status}
                  onSendChat={handleSendChat}
                  onClearLogs={() => void handleClearLogs()}
                />
              </>
            ) : activeSection === 'config' ? (
              <div className="max-w-3xl space-y-6">
                <ServerManager
                  config={config}
                  status={status}
                  onSaveConfig={handleSaveConfig}
                />
                <ConfigView config={config} status={status} onSave={handleSaveConfig} />
              </div>
            ) : activeSection === 'commands' ? (
              <CommandsView config={config} onSave={handleSaveConfig} />
            ) : (
              <ScriptExportView config={config} />
            )}
          </div>
        </main>
      </div>

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed bottom-5 right-5 z-50 rounded-lg border px-4 py-3 text-sm font-medium shadow-lg transition-opacity ${
            toast.tone === 'error'
              ? 'border-red-500/40 bg-[#1F1214] text-red-200'
              : 'border-emerald-500/40 bg-[#10201A] text-emerald-200'
          }`}
        >
          {toast.message}
        </div>
      )}
    </div>
  );
}
