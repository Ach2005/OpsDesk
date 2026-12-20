import axios from 'axios';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:5000/api',
  withCredentials: true,
  headers: { 'X-OpsDesk': '1' },
});

api.interceptors.response.use(response => response, error => {
  if (error.response?.status === 401 && error.config?.url !== '/auth/login')
    window.dispatchEvent(new Event('session-ended'));
  return Promise.reject(error);
});

export default api;

export function errorMessage(error: unknown): string | undefined {
  if (axios.isAxiosError<{ message: string }>(error)) return error.response?.data?.message;
}
