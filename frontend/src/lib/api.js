import axios from "axios";
import { de } from "./i18n";

const BACKEND_URL = (process.env.REACT_APP_BACKEND_URL || "").replace(/\/+$/, "");
export const API = `${BACKEND_URL}/api`;
const TOKEN_KEY = "kaeldor_token";

// Auth: JWT bearer token in localStorage (sent via the Authorization header below). This is an
// intentional stateless-JWT design, not a leak. XSS is mitigated by React's auto-escaping; there are
// no third-party scripts. `withCredentials` is on so the backend can also read a cookie if it sets one.
export const getToken = () => localStorage.getItem(TOKEN_KEY);
export const setToken = (t) => localStorage.setItem(TOKEN_KEY, t);
export const clearToken = () => localStorage.removeItem(TOKEN_KEY);

export const api = axios.create({
    baseURL: API,
    withCredentials: true,
});

api.interceptors.request.use((config) => {
    const token = getToken();
    if (token) config.headers.Authorization = `Bearer ${token}`;
    return config;
});

export function formatApiError(detail) {
    if (detail == null) return de("Something went wrong. Please try again.");
    if (typeof detail === "string") return de(detail);
    if (Array.isArray(detail))
        return detail
            .map((e) => (e && typeof e.msg === "string" ? de(e.msg) : JSON.stringify(e)))
            .filter(Boolean)
            .join(" ");
    if (detail && typeof detail.msg === "string") return de(detail.msg);
    return String(detail);
}

export function errMessage(e) {
    return formatApiError(e?.response?.data?.detail) || e?.message || "Request failed";
}
