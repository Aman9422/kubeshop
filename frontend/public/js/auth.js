export const TOKEN_STORAGE_KEY = "kubeshop.token";

let memoryToken = null;
let currentUser = null;
let storageAvailable = true;

export function getToken() {
  if (!storageAvailable) return memoryToken;

  try {
    const stored = sessionStorage.getItem(TOKEN_STORAGE_KEY);
    memoryToken = stored;
    return stored;
  } catch {
    storageAvailable = false;
    return memoryToken;
  }
}

export function setToken(token) {
  memoryToken = token;
  try {
    sessionStorage.setItem(TOKEN_STORAGE_KEY, token);
    storageAvailable = true;
  } catch {
    storageAvailable = false;
  }
}

export function clearToken() {
  memoryToken = null;
  currentUser = null;
  try {
    sessionStorage.removeItem(TOKEN_STORAGE_KEY);
    storageAvailable = true;
  } catch {
    storageAvailable = false;
  }
}

export function getCurrentUser() {
  return currentUser;
}

export function setCurrentUser(user) {
  currentUser = user;
}
