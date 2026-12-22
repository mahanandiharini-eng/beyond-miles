import axios from "axios";
export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "/api",
  timeout: 30000,
});
export const notify = (m) => window.onmessageapp?.(m);
api.interceptors.request.use((c) => {
  if (sessionStorage.token)
    c.headers.Authorization = "Bearer " + sessionStorage.token;
  return c;
});
api.interceptors.response.use(
  (r) => r,
  (e) => {
    if (axios.isCancel(e)) return Promise.reject(e);
    let d = e.response?.data?.detail;
    if (e.response?.status === 401) window.signout?.();
    notify(
      Array.isArray(d)
        ? d.map((i) => i.msg).join(" · ")
        : d || "Unable to connect. Try again.",
    );
    return Promise.reject(e);
  },
);
export const today = () => new Date().toLocaleDateString("sv-SE");
