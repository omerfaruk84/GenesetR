/**
 * @jest-environment node
 */
import { afterPollError, isTransientPollError, MAX_POLL_FAILURES, POLL_INTERVAL_MS, retryDelay } from './upload-polling';

const httpError = (status, headers = {}) => ({ response: { status, headers } });

test('network errors, 429 and 5xx are transient; 4xx are not', () => {
  expect(isTransientPollError(new Error('Network Error'))).toBe(true);
  expect(isTransientPollError(httpError(429))).toBe(true);
  expect(isTransientPollError(httpError(502))).toBe(true);
  expect(isTransientPollError(httpError(404))).toBe(false);
  expect(isTransientPollError(httpError(400))).toBe(false);
});

test('backoff grows, is capped and honours Retry-After', () => {
  expect(retryDelay(1)).toBe(POLL_INTERVAL_MS);
  expect(retryDelay(2)).toBe(2 * POLL_INTERVAL_MS);
  expect(retryDelay(20)).toBe(30000);
  expect(retryDelay(1, httpError(429, { 'retry-after': '10' }))).toBe(10000);
});

test('polling stops on a permanent error or after repeated failures only', () => {
  expect(afterPollError(httpError(503), 1)).toEqual({ stop: false, delay: POLL_INTERVAL_MS });
  expect(afterPollError(httpError(503), MAX_POLL_FAILURES).stop).toBe(true);
  expect(afterPollError(httpError(404), 1).stop).toBe(true);
});
