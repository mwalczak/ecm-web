import { ApiError } from './api/client';

/** The API's messages are written for people; network failures get a plain explanation. */
export function errorMessage(err: unknown): string {
  if (err instanceof ApiError) {
    if (err.status === 401) return 'Your key is not valid any more. Sign in again.';
    if (err.status === 429) return 'Too many requests. Wait a moment and try again.';
    if (err.status >= 500) return 'Something went wrong on the server. Try again in a moment.';
    return err.message;
  }
  if (err instanceof TypeError) return "Can't reach the server. Check your connection.";
  return err instanceof Error ? err.message : 'Something went wrong.';
}
