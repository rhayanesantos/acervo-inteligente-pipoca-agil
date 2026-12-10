"use client";

import { useSyncExternalStore } from "react";

// Same-tab changes do not fire the "storage" event, so writes made through
// writeLocalStorage() announce themselves with this one.
const LOCAL_CHANGE_EVENT = "pipoca-agil:local-storage";

export function readLocalStorage(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function writeLocalStorage(key: string, value: string) {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // localStorage unavailable (private mode): nothing to remember.
  }
  if (typeof window.dispatchEvent === "function") {
    window.dispatchEvent(new Event(LOCAL_CHANGE_EVENT));
  }
}

const subscribe = (callback: () => void) => {
  window.addEventListener("storage", callback);
  window.addEventListener(LOCAL_CHANGE_EVENT, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(LOCAL_CHANGE_EVENT, callback);
  };
};

/**
 * Current value of a localStorage key, kept up to date. `undefined` while
 * rendering on the server (nothing known yet), `null` when the key is unset.
 */
export function useLocalStorageValue(key: string): string | null | undefined {
  return useSyncExternalStore(
    subscribe,
    () => readLocalStorage(key),
    () => undefined,
  );
}
