import { getToken } from "./auth.js";

const API_BASE = "/api/v1";

export class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

function errorMessage(body, status) {
  if (body && typeof body.detail === "string") return body.detail;
  if (body && Array.isArray(body.detail)) {
    const messages = body.detail
      .map((item) => (item && typeof item.msg === "string" ? item.msg : ""))
      .filter(Boolean);
    if (messages.length > 0) return messages.join(" ");
  }
  return `Request failed (${status}). Please try again.`;
}

export async function apiRequest(path, options = {}) {
  const headers = new Headers(options.headers);
  const token = getToken();

  if (options.body !== undefined) {
    headers.set("Content-Type", "application/json");
  }
  if (token) headers.set("Authorization", `Bearer ${token}`);

  let response;
  try {
    response = await fetch(`${API_BASE}${path}`, { ...options, headers });
  } catch {
    throw new ApiError(
      "Cannot reach the shop. Check your connection and try again.",
      0,
    );
  }

  const contentType = response.headers.get("Content-Type") || "";
  let body = null;
  if (contentType.includes("application/json")) {
    try {
      body = await response.json();
    } catch {
      body = null;
    }
  } else {
    await response.text();
  }

  if (!response.ok) {
    const fallback =
      response.status >= 500
        ? "The shop is temporarily unavailable. Please try again."
        : errorMessage(body, response.status);
    throw new ApiError(fallback, response.status);
  }

  return body;
}
