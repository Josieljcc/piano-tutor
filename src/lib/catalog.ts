"use client";

export const CATALOG_EVENT = "piano-catalog";

export function notifyCatalogChanged() {
  window.dispatchEvent(new Event(CATALOG_EVENT));
}
