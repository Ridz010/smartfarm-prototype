"use client";

import { useCallback, useSyncExternalStore } from "react";

const EVENT = "toga-local-setting";

function subscribe(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(EVENT, onChange);
  };
}

/** A string persisted in localStorage on this phone, shared by every component that reads it. */
export function useLocalSetting(key: string, fallback: string): [string, (v: string) => void] {
  const value = useSyncExternalStore(
    subscribe,
    () => window.localStorage.getItem(key) ?? fallback,
    () => fallback,
  );
  const set = useCallback(
    (v: string) => {
      window.localStorage.setItem(key, v);
      window.dispatchEvent(new Event(EVENT));
    },
    [key],
  );
  return [value, set];
}
