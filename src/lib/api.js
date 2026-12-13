import axios from "axios";

const BACKEND = process.env.REACT_APP_BACKEND_URL || "https://solestudio.onrender.com";

const API = axios.create({
  baseURL: `${BACKEND}/api`,
  withCredentials: true,
});

API.interceptors.response.use(
  (r) => r,
  async (error) => {
    const original = error.config;
    if (
      error.response?.status === 401 &&
      !original._retried &&
      !original.url.includes("/auth/")
    ) {
      original._retried = true;
      try {
        await API.post("/auth/refresh");
        return API(original);
      } catch (e) {
        /* fall through */
      }
    }
    return Promise.reject(error);
  }
);

export const fileUrl = (u) =>
  !u ? u : u.startsWith("/api/") ? `${BACKEND}${u}` : u;

export function apiError(e, fallback = "Something went wrong. Please try again.") {
  const d = e?.response?.data?.detail;
  if (typeof d === "string") return d;
  if (Array.isArray(d)) return d.map((x) => (x && x.msg) || JSON.stringify(x)).join(", ");
  return fallback;
}

export default API;
