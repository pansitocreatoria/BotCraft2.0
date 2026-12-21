export type ParseServerResult =
  | { ok: true; host: string; port: number }
  | { ok: false; error: string };

/**
 * Parses server input in the required format:
 *   IP:"server.aternos.me" Puerto:"00000"
 * Also tolerates optional spaces after colons, missing quotes, or `host:port` / `host port`.
 */
export function parseServerInput(rawInput: string): ParseServerResult {
  const input = rawInput.trim();
  if (!input) {
    return {
      ok: false,
      error: 'Escribe el servidor con el formato: IP:"server.aternos.me" Puerto:"00000"',
    };
  }

  // Primary format: IP:"server.aternos.me" Puerto:"00000"
  const labeledMatch = input.match(
    /^ip\s*:\s*"?([^\s"]+)"?\s+puerto\s*:\s*"?(\d{1,5})"?$/i,
  );
  if (labeledMatch) {
    return validateParsedParts(labeledMatch[1], labeledMatch[2]);
  }

  // Fallback: host:port or host port
  const compactMatch = input.match(/^([^\s:"]+)(?::|\s+)(\d{1,5})$/);
  if (compactMatch) {
    return validateParsedParts(compactMatch[1], compactMatch[2]);
  }

  return {
    ok: false,
    error: 'Formato inválido. Usa: IP:"server.aternos.me" Puerto:"00000"',
  };
}

function validateParsedParts(rawHost: string, rawPort: string): ParseServerResult {
  const host = rawHost.trim();
  const port = Number.parseInt(rawPort, 10);

  if (!host || host.length > 253) {
    return { ok: false, error: 'La IP o dominio del servidor no es válida.' };
  }
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    return { ok: false, error: 'El puerto debe ser un número entre 1 y 65535.' };
  }

  return { ok: true, host, port };
}

export function formatServerLabel(host: string, port: number): string {
  return `IP:"${host}" Puerto:"${String(port).padStart(1, '0')}"`;
}
