// Map supabase-js / fetch failures to the outbox SendResult. Never drop a player's workout: a transient failure is a retry.
import type { SendResult } from '../state/outbox';

/** Best-effort HTTP status from a FunctionsHttpError (context is a Response), a PostgREST error, or a plain object. */
export function statusOf(err: unknown): number | undefined {
  const e = err as { status?: unknown; context?: { status?: unknown } } | null;
  if (typeof e?.status === 'number') return e.status;
  if (typeof e?.context?.status === 'number') return e.context.status;
  return undefined;
}

export function messageOf(err: unknown): string {
  const m = (err as { message?: unknown } | null)?.message;
  return typeof m === 'string' && m ? m : String(err);
}

/** Network failure (no HTTP response) -> retry. 401/408/425/429/5xx -> retry. 409 -> conflict. Other 4xx -> rejected. */
export function mapErrorToSendResult(err: unknown): SendResult {
  const status = statusOf(err);
  const name = (err as { name?: unknown } | null)?.name;
  if (status === undefined) return { status: 'retry', error: name === 'FunctionsFetchError' || err instanceof TypeError ? `network: ${messageOf(err)}` : messageOf(err) };
  if (status === 409) return { status: 'conflict', reason: messageOf(err) };
  if (status === 401 || status === 408 || status === 425 || status === 429 || status >= 500) return { status: 'retry', error: `${status}: ${messageOf(err)}` };
  if (status >= 400) return { status: 'rejected', reason: `${status}: ${messageOf(err)}` };
  return { status: 'retry', error: `unexpected status ${status}` };
}
