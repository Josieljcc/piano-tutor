"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

export const CATALOG_EVENT = "piano-catalog";

export function notifyCatalogChanged() {
  window.dispatchEvent(new Event(CATALOG_EVENT));
}

export function CatalogRefresh() {
  const router = useRouter();
  useEffect(() => {
    const refresh = () => router.refresh();
    refresh();
    window.addEventListener(CATALOG_EVENT, refresh);
    window.addEventListener("popstate", refresh);
    window.addEventListener("pageshow", refresh);
    return () => {
      window.removeEventListener(CATALOG_EVENT, refresh);
      window.removeEventListener("popstate", refresh);
      window.removeEventListener("pageshow", refresh);
    };
  }, [router]);
  return null;
}
