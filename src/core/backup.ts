export const BACKUP_VERSION = 1;
export type Row = Record<string, string | number | null>;
export type Backup = { app: 'cut'; version: number; saved: string; tables: Record<string, Row[]> };

/** Checks a file before anything on the phone is replaced. */
export function readBackup(text: string, known: string[]): { ok: true; data: Backup } | { ok: false; why: string } {
  let j: unknown;
  try { j = JSON.parse(text); } catch { return { ok: false, why: 'This file is damaged or is not a Cut backup.' }; }
  const b = j as Partial<Backup> | null;
  if (!b || b.app !== 'cut' || typeof b.version !== 'number' || typeof b.tables !== 'object' || !b.tables) return { ok: false, why: 'This is not a Cut backup.' };
  if (b.version > BACKUP_VERSION) return { ok: false, why: 'This backup is from a newer version of Cut. Update the app first.' };
  for (const [t, rows] of Object.entries(b.tables)) {
    if (!known.includes(t)) return { ok: false, why: `This backup has a part this app does not know (${t}).` };
    if (!Array.isArray(rows) || rows.some((r) => typeof r !== 'object' || r === null || Object.values(r).some((v) => v !== null && typeof v !== 'string' && typeof v !== 'number')))
      return { ok: false, why: 'This backup is damaged.' };
  }
  if (!(b.tables.kv ?? []).some((r) => r.key === 'profile')) return { ok: false, why: 'This backup has no profile in it.' };
  return { ok: true, data: b as Backup };
}
