// Progress polling of an upload: transient failures (network, 408, 429, 5xx)
// are retried with backoff; only a real "failed" status, a permanent HTTP
// error or too many failures in a row end the polling.

export const POLL_INTERVAL_MS = 2000;
export const MAX_POLL_FAILURES = 8; // about 3 minutes of failures in a row
const MAX_BACKOFF_MS = 30000;

/** True when a failed progress request is worth retrying. */
export const isTransientPollError = (error) => {
  const status = error?.response?.status;
  if (!status) return true; // network error, timeout, server unreachable
  return status === 408 || status === 425 || status === 429 || status >= 500;
};

/** Delay before the next try after `failures` failures in a row (1, 2, ...). */
export const retryDelay = (failures, error) => {
  const retryAfter = Number(error?.response?.headers?.['retry-after']);
  const backoff = Math.min(POLL_INTERVAL_MS * 2 ** Math.max(failures - 1, 0), MAX_BACKOFF_MS);
  if (Number.isFinite(retryAfter) && retryAfter > 0) {
    return Math.min(Math.max(retryAfter * 1000, backoff), MAX_BACKOFF_MS * 2);
  }
  return backoff;
};

/**
 * What to do after a failed progress request: `{ stop: false, delay }` to try
 * again, `{ stop: true }` to give up.
 */
export const afterPollError = (error, failures) => {
  if (!isTransientPollError(error) || failures >= MAX_POLL_FAILURES) return { stop: true };
  return { stop: false, delay: retryDelay(failures, error) };
};
