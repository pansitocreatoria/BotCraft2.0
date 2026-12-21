import { Code2, Home, Menu, Settings, Terminal, X } from 'lucide-react';
import { useState } from 'react';
import type { BotStatus } from '../types/bot';

export type NavSection = 'panel' | 'config' | 'commands' | 'export';

interface SidebarProps {
  activeSection: NavSection;
  onSelectSection: (section: NavSection) => void;
  status: BotStatus;
  username: string;
  host: string;
  port: number;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const NAV_ITEMS: Array<{ id: NavSection; label: string; icon: typeof Home }> = [
  { id: 'panel', label: 'Panel', icon: Home },
  { id: 'config', label: 'Configuración', icon: Settings },
  { id: 'commands', label: 'Comandos', icon: Terminal },
  { id: 'export', label: 'Exportar script', icon: Code2 },
];

const STATUS_LABELS: Record<BotStatus, string> = {
  online: 'En línea',
  connecting: 'Conectando',
  error: 'Error',
  offline: 'Desconectado',
};

const STATUS_TEXT_COLOR: Record<BotStatus, string> = {
  online: 'text-emerald-400',
  connecting: 'text-amber-400',
  error: 'text-red-400',
  offline: 'text-slate-400',
};

export const BOT_AVATAR_URL = '/src/assets/images/voxel_bot_avatar_1797807874232.jpg';

export function BotAvatar({ size = 'md' }: { size?: 'sm' | 'md' | 'lg' }) {
  const [failed, setFailed] = useState(false);
  const dims =
    size === 'sm' ? 'h-9 w-9 rounded-lg' : size === 'lg' ? 'h-14 w-14 rounded-xl' : 'h-11 w-11 rounded-lg';

  if (failed) {
    return (
      <div
        className={`${dims} flex shrink-0 items-center justify-center border border-[#293545] bg-[#161E28] text-emerald-400`}
        aria-hidden="true"
      >
        <Terminal className="h-5 w-5" />
      </div>
    );
  }

  return (
    <img
      src={BOT_AVATAR_URL}
      alt="Avatar del bot de Minecraft"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`${dims} shrink-0 border border-[#293545] object-cover`}
    />
  );
}

export function Sidebar({
  activeSection,
  onSelectSection,
  status,
  username,
  host,
  port,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const content = (
    <div className="flex h-full flex-col bg-[#0E131A] border-r border-[#1F2936]">
      <div className="flex h-16 items-center justify-between px-5 border-b border-[#1F2936]">
        <button
          type="button"
          onClick={() => {
            onSelectSection('panel');
            onCloseMobile();
          }}
          className="flex items-center gap-3 text-left whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 rounded-md"
        >
          <BotAvatar size="sm" />
          <span className="text-[15px] font-semibold tracking-tight text-slate-100">
            LowedCraft Bot
          </span>
        </button>

        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Cerrar menú"
          className="lg:hidden inline-flex h-9 w-9 items-center justify-center rounded-md text-slate-400 hover:bg-[#19222E] hover:text-slate-100 transition-colors"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="flex-1 px-3 py-5 space-y-1" aria-label="Navegación principal">
        {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
          const active = activeSection === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => {
                onSelectSection(id);
                onCloseMobile();
              }}
              aria-current={active ? 'page' : undefined}
              className={`flex w-full items-center gap-3 rounded-lg px-3.5 py-2.5 text-sm font-medium whitespace-nowrap transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 ${
                active
                  ? 'bg-[#18222F] text-slate-100'
                  : 'text-slate-400 hover:bg-[#141C26] hover:text-slate-200'
              }`}
            >
              <Icon
                className={`h-4 w-4 shrink-0 ${active ? 'text-emerald-400' : 'text-slate-500'}`}
              />
              <span className="truncate">{label}</span>
            </button>
          );
        })}
      </nav>

      <div className="border-t border-[#1F2936] px-5 py-4 space-y-1.5">
        <div className="flex items-center justify-between text-xs">
          <span className="text-slate-500">Estado</span>
          <span className={`font-medium ${STATUS_TEXT_COLOR[status]}`}>
            {STATUS_LABELS[status]}
          </span>
        </div>
        <div className="text-xs font-medium text-slate-200 truncate">{username}</div>
        <div className="font-mono text-[11px] text-slate-500 truncate tabular-nums">
          {host ? `${host}:${port}` : 'Sin servidor'}
        </div>

        <div className="pt-2.5 mt-2.5 border-t border-[#19222E] flex items-center justify-between text-[11px] text-slate-400">
          <a
            href="https://www.tiktok.com/@adrian152011"
            target="_blank"
            rel="noreferrer"
            className="hover:text-emerald-400 transition-colors flex items-center gap-1 font-medium text-slate-300"
          >
            <span>@adrian152011</span>
          </a>
          <span className="text-[10px] text-slate-500 font-mono">Gemini AI</span>
        </div>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:block lg:w-60">
        {content}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-[1px]"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-64 max-w-[82vw] h-full shadow-2xl">{content}</aside>
        </div>
      )}
    </>
  );
}

export function MobileMenuButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label="Abrir menú"
      className="lg:hidden inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[#243040] bg-[#121820] text-slate-300 hover:bg-[#18222F] hover:text-slate-100 transition-colors shrink-0"
    >
      <Menu className="h-5 w-5" />
    </button>
  );
}
