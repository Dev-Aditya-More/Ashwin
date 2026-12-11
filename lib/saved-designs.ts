"use client";

import { useSyncExternalStore } from "react";

/**
 * "Save designs": visitors heart gallery photos and send the list on WhatsApp.
 * No login. The list lives in this browser's localStorage only (it can be empty or
 * unavailable in private mode, and every read/write is guarded for that).
 */

const KEY = "ashwin-saved-designs";
export const MAX_SAVED = 20;
const EMPTY: string[] = [];

const listeners = new Set<() => void>();
let cacheRaw: string | null = null;
let cache: string[] = EMPTY;

function read(): string[] {
  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(KEY);
  } catch {
    return cache; // storage blocked: keep whatever this tab has in memory
  }
  if (raw === cacheRaw) return cache;
  cacheRaw = raw;
  try {
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    cache = Array.isArray(parsed) ? parsed.filter((s): s is string => typeof s === "string") : EMPTY;
  } catch {
    cache = EMPTY;
  }
  return cache;
}

function write(next: string[]) {
  cache = next;
  try {
    cacheRaw = JSON.stringify(next);
    window.localStorage.setItem(KEY, cacheRaw);
  } catch {
    cacheRaw = null; // not persisted, but the in-memory list still works for this visit
  }
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  // Keep several open tabs in step.
  const onStorage = (e: StorageEvent) => e.key === KEY && listener();
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

/** The saved photo paths (e.g. "/gallery/bedroom-03.jpeg"), oldest first. Empty during server render. */
export function useSavedDesigns(): string[] {
  return useSyncExternalStore(subscribe, read, () => EMPTY);
}

/** Adds or removes a photo. Returns false if the list is full. */
export function toggleSaved(src: string): boolean {
  const list = read();
  if (list.includes(src)) {
    write(list.filter((s) => s !== src));
    return true;
  }
  if (list.length >= MAX_SAVED) return false;
  write([...list, src]);
  return true;
}

export function removeSaved(src: string) {
  write(read().filter((s) => s !== src));
}

export function clearSaved() {
  write(EMPTY);
}
