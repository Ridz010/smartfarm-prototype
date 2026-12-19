"use client";

import { useState } from "react";
import { useLocalSetting } from "./use-local-setting";

/**
 * Name field pre-filled with the last name used on this phone, so kader do not
 * retype it for every entry. `remember` stores it after a successful save.
 */
export function useKaderName() {
  const [saved, remember] = useLocalSetting("toga-kader-name", "");
  const [edited, setEdited] = useState<string | null>(null);
  const name = edited ?? saved;
  return [name, setEdited as (v: string) => void, (n: string) => remember(n.trim())] as const;
}
