/**
 * Build canonical .env string from env vars.
 * Values are escaped for .env format (quotes if needed, escape newlines).
 */
export function buildEnvString(entries: Array<{ key: string; value: string }>): string {
  const lines: string[] = [];
  for (const { key, value } of entries) {
    const safeKey = key.replace(/[^a-zA-Z0-9_]/g, (c) => `\\${c}`);
    const needsQuotes = /[\s#"']/.test(value) || value.includes("\\");
    const escaped = value
      .replace(/\\/g, "\\\\")
      .replace(/"/g, '\\"')
      .replace(/\n/g, "\\n")
      .replace(/\r/g, "\\r");
    const out = needsQuotes ? `"${escaped}"` : escaped;
    lines.push(`${safeKey}=${out}`);
  }
  return lines.join("\n");
}

/**
 * Parse .env-style content into key/value pairs.
 * Handles quoted values and basic escapes.
 */
export function parseEnvString(content: string): Array<{ key: string; value: string }> {
  const entries: Array<{ key: string; value: string }> = [];
  const lines = content.split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq <= 0) continue;
    let key = trimmed.slice(0, eq).trim().replace(/\\(.)/g, "$1");
    let value = trimmed.slice(eq + 1).trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1).replace(/\\(.)/g, (_, c) => (c === "n" ? "\n" : c === "r" ? "\r" : c));
    }
    entries.push({ key, value });
  }
  return entries;
}
