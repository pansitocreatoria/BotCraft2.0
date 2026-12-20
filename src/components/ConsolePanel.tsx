import { Check, Copy, Search, Send, Trash2 } from 'lucide-react';
import { type FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import type { BotLogEntry, BotStatus, LogLevel } from '../types/bot';

type LogFilter = 'all' | 'chat' | 'system' | 'errors';

interface ConsolePanelProps {
  logs: BotLogEntry[];
  status: BotStatus;
  onSendChat: (message: string) => Promise<boolean>;
  onClearLogs: () => void;
}

const TAG_STYLE: Record<LogLevel, string> = {
  ok: 'text-emerald-400',
  chat: 'text-sky-400',
  info: 'text-slate-300',
  warn: 'text-amber-400',
  error: 'text-red-400',
  kicked: 'text-amber-400',
  desc: 'text-slate-400',
};

const MESSAGE_STYLE: Record<LogLevel, string> = {
  ok: 'text-emerald-200',
  chat: 'text-slate-100',
  info: 'text-slate-300',
  warn: 'text-amber-200',
  error: 'text-red-300',
  kicked: 'text-amber-200',
  desc: 'text-slate-400',
};

function formatTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '--:--:--';
  return date.toLocaleTimeString('es-ES', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });
}

const FILTER_OPTIONS: Array<{ id: LogFilter; label: string }> = [
  { id: 'all', label: 'Todos' },
  { id: 'chat', label: 'Chat' },
  { id: 'system', label: 'Sistema' },
  { id: 'errors', label: 'Errores' },
];

export function ConsolePanel({ logs, status, onSendChat, onClearLogs }: ConsolePanelProps) {
  const [filter, setFilter] = useState<LogFilter>('all');
  const [search, setSearch] = useState('');
  const [autoScroll, setAutoScroll] = useState(true);
  const [chatInput, setChatInput] = useState('');
  const [sending, setSending] = useState(false);
  const [copied, setCopied] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  const filteredLogs = useMemo(() => {
    const query = search.trim().toLowerCase();
    return logs.filter((entry) => {
      if (filter === 'chat' && entry.level !== 'chat' && entry.tag !== 'BOT') {
        return false;
      }
      if (
        filter === 'system' &&
        entry.level !== 'ok' &&
        entry.level !== 'info' &&
        entry.level !== 'desc'
      ) {
        return false;
      }
      if (
        filter === 'errors' &&
        entry.level !== 'error' &&
        entry.level !== 'kicked' &&
        entry.level !== 'warn'
      ) {
        return false;
      }
      if (!query) return true;
      return (
        entry.message.toLowerCase().includes(query) ||
        entry.tag.toLowerCase().includes(query)
      );
    });
  }, [logs, filter, search]);

  useEffect(() => {
    if (!autoScroll || !scrollRef.current) return;
    scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [filteredLogs, autoScroll]);

  const handleCopyLogs = async () => {
    const text = filteredLogs
      .map((entry) => `${formatTime(entry.timestamp)} [${entry.tag}] ${entry.message}`)
      .join('\n');
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // clipboard blocked in restricted iframe
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim() || status !== 'online' || sending) return;
    setSending(true);
    const ok = await onSendChat(chatInput.trim());
    setSending(false);
    if (ok) {
      setChatInput('');
    }
  };

  const isOnline = status === 'online';

  return (
    <section
      aria-label="Consola en vivo"
      className="flex flex-col rounded-xl border border-[#222C38] bg-[#121820] overflow-hidden"
    >
      <div className="flex flex-col gap-3 border-b border-[#1F2936] px-5 py-4 xl:flex-row xl:items-center xl:justify-between">
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="text-[15px] font-semibold text-slate-100 whitespace-nowrap">
            Consola en vivo
          </h2>

          <div
            className="inline-flex items-center gap-1 rounded-lg bg-[#0D1219] p-1 border border-[#1E2835]"
            role="tablist"
            aria-label="Filtrar registros"
          >
            {FILTER_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                role="tab"
                aria-selected={filter === opt.id}
                onClick={() => setFilter(opt.id)}
                className={`rounded-md px-2.5 py-1 text-xs font-medium whitespace-nowrap transition-colors ${
                  filter === opt.id
                    ? 'bg-[#1D2836] text-slate-100'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative flex-1 min-w-[180px] sm:flex-none sm:w-52">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500"
              aria-hidden="true"
            />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar en consola..."
              aria-label="Buscar en consola"
              className="w-full rounded-lg border border-[#243040] bg-[#0D1219] py-1.5 pl-8 pr-3 text-xs text-slate-100 placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none"
            />
          </div>

          <button
            type="button"
            onClick={() => setAutoScroll((v) => !v)}
            className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
              autoScroll
                ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                : 'border-[#243040] bg-[#0D1219] text-slate-400 hover:text-slate-200'
            }`}
          >
            Auto-scroll
          </button>

          <button
            type="button"
            onClick={handleCopyLogs}
            disabled={filteredLogs.length === 0}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#243040] bg-[#0D1219] px-2.5 py-1.5 text-xs font-medium text-slate-300 hover:bg-[#19222E] hover:text-white transition-colors disabled:opacity-40 whitespace-nowrap"
          >
            {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
            <span>{copied ? 'Copiado' : 'Copiar'}</span>
          </button>

          <button
            type="button"
            onClick={onClearLogs}
            disabled={logs.length === 0}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#243040] bg-[#0D1219] px-2.5 py-1.5 text-xs font-medium text-slate-300 hover:bg-[#19222E] hover:text-red-300 transition-colors disabled:opacity-40 whitespace-nowrap"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>Limpiar</span>
          </button>
        </div>
      </div>

      <div
        ref={scrollRef}
        className="h-[340px] sm:h-[380px] overflow-y-auto bg-[#0A0E14] px-5 py-4 font-mono text-[13px] leading-relaxed"
      >
        {filteredLogs.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center text-center font-sans">
            <p className="text-sm font-medium text-slate-300">
              {logs.length === 0
                ? 'La consola está vacía'
                : 'No hay registros que coincidan con el filtro'}
            </p>
            <p className="mt-1 text-xs text-slate-500 max-w-sm">
              {logs.length === 0
                ? 'Enciende el bot para ver en tiempo real los eventos de conexión, mensajes del chat y respuestas automáticas.'
                : 'Cambia la pestaña de filtro o borra el texto de búsqueda para ver todos los eventos.'}
            </p>
          </div>
        ) : (
          <div className="space-y-1.5">
            {filteredLogs.map((entry) => (
              <div
                key={entry.id}
                className="flex items-start gap-3 break-words rounded px-1.5 py-0.5 hover:bg-[#111720]"
              >
                <span className="shrink-0 text-slate-500 tabular-nums select-none">
                  {formatTime(entry.timestamp)}
                </span>
                <span
                  className={`shrink-0 w-16 font-semibold ${TAG_STYLE[entry.level]}`}
                >
                  [{entry.tag}]
                </span>
                <span className={`min-w-0 flex-1 ${MESSAGE_STYLE[entry.level]}`}>
                  {entry.message}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      <form
        onSubmit={handleSubmit}
        className="flex items-center gap-3 border-t border-[#1F2936] bg-[#10161E] px-5 py-3.5"
      >
        <input
          type="text"
          value={chatInput}
          onChange={(e) => setChatInput(e.target.value)}
          disabled={!isOnline || sending}
          maxLength={256}
          placeholder={
            isOnline
              ? 'Escribe un mensaje para enviarlo al chat del servidor...'
              : 'Enciende el bot para enviar mensajes al chat...'
          }
          aria-label="Mensaje para el chat del servidor"
          className="min-w-0 flex-1 rounded-lg border border-[#243040] bg-[#0A0E14] px-3.5 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none disabled:opacity-55"
        />
        <button
          type="submit"
          disabled={!isOnline || sending || !chatInput.trim()}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white whitespace-nowrap shrink-0 hover:bg-emerald-500 transition-colors disabled:opacity-40 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
        >
          <Send className="h-4 w-4 shrink-0" />
          <span>Enviar</span>
        </button>
      </form>
    </section>
  );
}
