import axios from "axios";

// The JWT lives in an httpOnly cookie set by the server, so it is never
// stored in localStorage or readable by JavaScript. withCredentials sends it.
const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "/api",
  withCredentials: true,
  timeout: 60000,
});

let onUnauthorized = null;
export function setUnauthorizedHandler(fn) {
  onUnauthorized = fn;
}

api.interceptors.response.use(
  (res) => res,
  (err) => {
    const status = err.response?.status;
    const url = err.config?.url || "";
    if (status === 401 && !url.startsWith("/auth/") && onUnauthorized) onUnauthorized();
    return Promise.reject(err);
  }
);

export function errorMessage(err, fallback = "Something went wrong") {
  if (err.code === "ECONNABORTED") return "The request timed out. Please try again.";
  if (!err.response) return "Can't reach the server. Check your connection.";
  return err.response.data?.error || fallback;
}

export default api;
