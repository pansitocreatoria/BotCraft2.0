import { Check, Copy, Download } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { BotConfig } from '../types/bot';
import {
  generateBotScript,
  generateColabSnippet,
  generateTermuxSnippet,
} from '../utils/scriptGenerator';

type ScriptFormat = 'node' | 'colab' | 'termux';

interface ScriptExportViewProps {
  config: BotConfig;
}

export function ScriptExportView({ config }: ScriptExportViewProps) {
  const [format, setFormat] = useState<ScriptFormat>('node');
  const [copied, setCopied] = useState(false);

  const code = useMemo(() => {
    if (format === 'node') return generateBotScript(config);
    if (format === 'colab') return generateColabSnippet(config);
    return generateTermuxSnippet(config);
  }, [config, format]);

  const fileName =
    format === 'node'
      ? 'bot.js'
      : format === 'colab'
        ? 'lowedcraft_bot_colab.py'
        : 'instalar_termux.sh';

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // clipboard blocked
    }
  };

  const handleDownload = () => {
    const blob = new Blob([code], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="max-w-4xl space-y-6">
      <section className="rounded-xl border border-[#222C38] bg-[#121820] overflow-hidden">
        <div className="flex flex-col gap-4 border-b border-[#1F2936] px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-lg font-semibold text-slate-100">Exportar script</h1>
            <p className="mt-1 text-sm text-slate-400">
              Copia o descarga el código actualizado con tu host, puerto y comandos para ejecutarlo
              en tu PC o en Google Colab.
            </p>
          </div>

          <div
            className="inline-flex items-center gap-1 rounded-lg border border-[#1E2835] bg-[#0D1219] p-1 shrink-0"
            role="tablist"
            aria-label="Formato del script"
          >
            <button
              type="button"
              role="tab"
              aria-selected={format === 'node'}
              onClick={() => setFormat('node')}
              className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                format === 'node'
                  ? 'bg-[#1D2836] text-slate-100'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Node.js (bot.js)
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={format === 'colab'}
              onClick={() => setFormat('colab')}
              className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                format === 'colab'
                  ? 'bg-[#1D2836] text-slate-100'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Google Colab
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={format === 'termux'}
              onClick={() => setFormat('termux')}
              className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                format === 'termux'
                  ? 'bg-[#1D2836] text-slate-100'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Termux (Android)
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#1F2936] bg-[#0F151D] px-6 py-3">
          <span className="font-mono text-xs text-slate-400">{fileName}</span>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void handleCopy()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#2A3646] bg-[#18202B] px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-[#1F2A38] transition-colors whitespace-nowrap"
            >
              {copied ? (
                <Check className="h-3.5 w-3.5 text-emerald-400" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              <span>{copied ? 'Copiado' : 'Copiar código'}</span>
            </button>
            <button
              type="button"
              onClick={handleDownload}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500 transition-colors whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Descargar {fileName}</span>
            </button>
          </div>
        </div>

        <pre className="max-h-[460px] overflow-auto bg-[#0A0E14] px-6 py-5 font-mono text-[12.5px] leading-relaxed text-slate-200">
          <code>{code}</code>
        </pre>
      </section>
    </div>
  );
}
