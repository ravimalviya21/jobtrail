"use client";

import { createContext, useContext } from "react";
import type { Lookups } from "@/lib/queries/lookups";

const LookupsContext = createContext<Lookups | null>(null);

/** Makes the app layout's reference lists (companies, resumes, …) available to forms. */
export function LookupsProvider({
  value,
  children,
}: {
  value: Lookups;
  children: React.ReactNode;
}) {
  return <LookupsContext.Provider value={value}>{children}</LookupsContext.Provider>;
}

export function useLookups(): Lookups {
  const ctx = useContext(LookupsContext);
  if (!ctx) throw new Error("useLookups must be used inside <LookupsProvider>");
  return ctx;
}
