"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { CATALOG_EVENT } from "@/lib/catalog";

export function CatalogRefresh() {
  const router = useRouter();
  useEffect(() => {
    const refresh = () => router.refresh();
    refresh();
    window.addEventListener(CATALOG_EVENT, refresh);
    return () => window.removeEventListener(CATALOG_EVENT, refresh);
  }, [router]);
  return null;
}
