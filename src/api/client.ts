// Typed client for the ECM API. Types come from its OpenAPI document (`npm run api:types`).
// In the browser the API lives under /api on the same origin (nginx in production, Vite's proxy in development).
import createClient, { type Middleware } from 'openapi-fetch';
import { getKey, setKey } from '../auth';
import type { components, paths } from './schema';

export type Schemas = components['schemas'];
export type Me = Schemas['Me'];
export type Level = Schemas['Level'];
export type Student = Schemas['Student'];
export type Category = Schemas['Category'];
export type CategoryRef = Schemas['CategoryRef'];
export type Exercise = Schemas['Exercise'];
export type ExerciseRef = Schemas['ExerciseRef'];
export type Item = Schemas['Item'];
export type ItemInput = Schemas['ItemInput'];
export type ItemType = Schemas['ItemType'];
export type Assignment = Schemas['Assignment'];
export type AssignmentStatus = Schemas['AssignmentStatus'];
export type Attempt = Schemas['Attempt'];
export type Answer = Schemas['Answer'];
export type Score = Schemas['Score'];
export type Mistake = Schemas['Mistake'];
export type Progress = Schemas['Progress'];
export type StudentContext = Schemas['StudentContext'];
export type ApiKey = Schemas['ApiKey'];
export type NewApiKey = Schemas['NewApiKey'];
export type QuizFile = Schemas['QuizFile'];

export const LEVELS: Level[] = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

const auth: Middleware = {
  onRequest({ request }) {
    const key = getKey();
    if (key) request.headers.set('authorization', `Bearer ${key}`);
    return request;
  },
  onResponse({ response }) {
    // The key was revoked: sign out everywhere.
    if (response.status === 401 && getKey()) setKey(null);
    return response;
  },
};

export const api = createClient<paths>({ baseUrl: '/api' });
api.use(auth);

/** Returns the data or throws an ApiError with the API's `{ error, message }`. */
export async function unwrap<T>(call: Promise<{ data?: T; error?: unknown; response: Response }>): Promise<T> {
  const { data, error, response } = await call;
  if (!response.ok || error !== undefined) {
    const body = (error ?? {}) as { error?: string; message?: string };
    throw new ApiError(response.status, body.error ?? 'error', body.message ?? response.statusText);
  }
  return data as T;
}
