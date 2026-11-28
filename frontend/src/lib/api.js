import axios from "axios";

export const api = axios.create({
  baseURL: `${(import.meta.env.VITE_API_URL || "").replace(/\/$/, "")}/api`,
  timeout: 15000,
});

export function errorMessage(error, fallback) {
  const message = error.response?.data?.message;
  if (!message) return fallback;
  const known = {
    IDENTITY_NOT_FOUND:
      "That handle wasn’t found. Check it or create an account.",
    INVALID_ACCESS_KEY: "The password is incorrect. Please try again.",
    "ERROR: HANDLE_ALREADY_RESERVED":
      "That handle is taken. Choose another one.",
  };
  return known[message] || message.replaceAll("_", " ");
}
