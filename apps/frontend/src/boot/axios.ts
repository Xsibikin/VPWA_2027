import { defineBoot } from '#q-app';
import axios, { type AxiosError } from 'axios';

// Address of the AdonisJS server. In development it runs on port 3333 of the machine that served
// this page, so the app also works when opened from another computer in the network
// (http://192.168.x.x:9000), where "localhost" would point to that other computer.
export const API_URL =
  import.meta.env.API_URL || `${window.location.protocol}//${window.location.hostname}:3333`;

// HTTP client for the AdonisJS API (based on Slek Lite part 2, doc. Kuric).
const api = axios.create({
  baseURL: `${API_URL}/api/v1`,
  // send the session cookie also to the API server running on another port
  withCredentials: true,
});

interface ErrorBody {
  message?: string;
  errors?: { message: string }[];
}

// The UI shows `error.message` in a toast, so turn the server's answer into a readable Error:
// VineJS validation errors (422) come as { errors: [...] }, rule errors (403, 404, 409) as { message }.
api.interceptors.response.use(undefined, (error: AxiosError<ErrorBody>) => {
  const body = error.response?.data;
  const message = body?.errors?.[0]?.message ?? body?.message ?? error.message;
  return Promise.reject(Object.assign(new Error(message), { status: error.response?.status }));
});

export default defineBoot(() => {});

export { api };
