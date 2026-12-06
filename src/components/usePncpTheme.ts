"use client";

import { useState, useEffect, useCallback } from "react";

const THEME_STORAGE_KEY = "pncp_theme";
const THEME_EVENT_NAME = "pncp-theme-change";

/**
 * Hook compartilhado de tema Light Editorial Glass (padrão) / Dark Obsidian Glass.
 * Sincroniza todas as telas via localStorage ("pncp_theme") sem piscar (FOUC).
 */
export function usePncpTheme() {
  const [darkMode, setDarkMode] = useState<boolean>(false);
  const [mounted, setMounted] = useState<boolean>(false);

  useEffect(() => {
    setMounted(true);
    const applyFromStorage = () => {
      try {
        const saved = localStorage.getItem(THEME_STORAGE_KEY);
        const isDark = saved === "dark";
        setDarkMode(isDark);
        document.documentElement.classList.toggle("dark", isDark);
      } catch {
        setDarkMode(false);
      }
    };

    applyFromStorage();

    const onStorage = (e: StorageEvent) => {
      if (e.key === THEME_STORAGE_KEY) applyFromStorage();
    };
    const onCustomTheme = () => applyFromStorage();

    window.addEventListener("storage", onStorage);
    window.addEventListener(THEME_EVENT_NAME, onCustomTheme);
    return () => {
      window.removeEventListener("storage", onStorage);
      window.removeEventListener(THEME_EVENT_NAME, onCustomTheme);
    };
  }, []);

  const toggleDarkMode = useCallback(() => {
    if (typeof document === "undefined") return;
    const isCurrentlyDark = document.documentElement.classList.contains("dark");
    const next = !isCurrentlyDark;
    try {
      document.documentElement.classList.toggle("dark", next);
      localStorage.setItem(THEME_STORAGE_KEY, next ? "dark" : "light");
      setDarkMode(next);
      window.dispatchEvent(new Event(THEME_EVENT_NAME));
    } catch {
      setDarkMode(next);
    }
  }, []);

  return { darkMode, mounted, toggleDarkMode };
}
