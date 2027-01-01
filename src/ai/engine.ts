import { File, Paths } from 'expo-file-system';
import { initLlama, LlamaContext } from 'llama.rn';
import { checkReply, COACH_RULES, coachPrompt, CoachState, factLines, plainReply, safetyReply } from '../core/coach';

export const MODEL = 'brain-lfm25.gguf';
export const MODEL_BYTES = 695751488;
const target = () => new File(Paths.document, MODEL);
/** Only the first install carries the model. Later updates reuse the copy in app storage. */
const packed = () => new File(Paths.bundle, MODEL);

export type BrainState = 'missing' | 'packed' | 'ready';
export function brainState(): BrainState {
  try { const f = target(); if (f.exists && f.size === MODEL_BYTES) return 'ready'; } catch {}
  try { if (packed().exists) return 'packed'; } catch {}
  return 'missing';
}
export async function unpackBrain() {
  if (Paths.availableDiskSpace < MODEL_BYTES + 3e8) throw new Error('Your phone needs about 1 GB of free space for this.');
  const f = target();
  if (f.exists) f.delete();
  await packed().copy(f);
  if (target().size !== MODEL_BYTES) { target().delete(); throw new Error('The copy did not finish. Try again.'); }
}
export async function importBrain(): Promise<boolean> {
  const r = await File.pickFileAsync();
  if (r.canceled) return false;
  if (r.result.size !== MODEL_BYTES) throw new Error('That is not the Cut brain file.');
  const f = target();
  if (f.exists) f.delete();
  await r.result.copy(f);
  return true;
}

let ctx: LlamaContext | null = null, loading: Promise<LlamaContext> | null = null, idle: ReturnType<typeof setTimeout> | null = null;
async function load() {
  if (idle) clearTimeout(idle);
  if (ctx) return ctx;
  loading ??= initLlama({ model: target().uri, n_ctx: 2048, n_batch: 256, n_threads: 4, use_mlock: false, use_mmap: true, n_gpu_layers: 0 })
    .then((c) => (ctx = c)).finally(() => { loading = null; });
  return loading;
}
/** The model holds close to 1 GB of memory, so it is dropped after two idle minutes. */
export function rest() {
  if (idle) clearTimeout(idle);
  idle = setTimeout(() => { const c = ctx; ctx = null; Promise.resolve(c?.release()).catch(() => {}); }, 120000);
}
let cancelled = false;
/** llama.rn types stopCompletion as a promise, but it can return nothing, so nothing is chained to it. */
export function stop() { cancelled = true; try { void ctx?.stopCompletion(); } catch {} }

export type Answer = { text: string; from: 'safety' | 'ai' | 'app' };
/** Long enough for a slow phone. After this the answer from the user's own numbers stays. */
const LIMIT_MS = 75000;
/** `onDraft` gets a correct answer at once. Model text is returned only after checkReply, so it is never shown half done. */
export async function ask(s: CoachState, q: string, onDraft: (t: string) => void): Promise<Answer> {
  const safe = safetyReply(q);
  if (safe) return { text: safe, from: 'safety' };
  const plain: Answer = { text: plainReply(s, q), from: 'app' };
  if (brainState() !== 'ready') return plain;
  onDraft(plain.text);
  cancelled = false;
  let timer: ReturnType<typeof setTimeout> | null = null;
  try {
    const c = await load();
    if (cancelled) return plain;
    timer = setTimeout(stop, LIMIT_MS);
    const r = await c.completion({
      messages: [{ role: 'system', content: COACH_RULES }, { role: 'user', content: coachPrompt(s, q) }],
      n_predict: 170, temperature: 0.3, top_p: 0.9, penalty_repeat: 1.05, enable_thinking: false, jinja: true,
    });
    const out = (r.content || r.text).replace(/<think>[\s\S]*?(<\/think>|$)/g, '').trim();
    console.log(`coach: ${r.timings.prompt_n} in at ${r.timings.prompt_per_second.toFixed(1)}/s, ${r.timings.predicted_n} out at ${r.timings.predicted_per_second.toFixed(1)}/s`);
    if (!cancelled && !r.interrupted && checkReply(out, `${factLines(s, q).join('\n')}\n${q}`, s.profile.currency)) return { text: out, from: 'ai' };
  } catch (e) { console.warn('model failed', e); } finally { if (timer) clearTimeout(timer); rest(); }
  return plain;
}
