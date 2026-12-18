import { ApiError, apiRequest } from "./api.js";
import { clearToken, getToken, setCurrentUser } from "./auth.js";

let authNotice = "";
let returnTo = "";

export function hasToken() {
  return Boolean(getToken());
}

export function setAuthNavigation(target, message) {
  returnTo = target;
  authNotice = message;
}

export function consumeAuthNotice() {
  const message = authNotice;
  authNotice = "";
  return message;
}

export function consumeReturnTo() {
  const target = returnTo || "#/";
  returnTo = "";
  return target;
}

export async function restoreSession() {
  if (!hasToken()) return;

  try {
    const user = await apiRequest("/auth/me");
    setCurrentUser(user);
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      clearToken();
    }
  }
}

export function expireSession(target) {
  clearToken();
  setAuthNavigation(target, "Your session expired");
}
