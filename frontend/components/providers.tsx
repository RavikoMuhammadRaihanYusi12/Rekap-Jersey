"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { applyTheme, getTheme } from "@/lib/theme";

export function Providers({ children }: { children: React.ReactNode }) {
  const [client] = useState(() => new QueryClient());

  // ponytail: tema dipasang setelah hydrasi, jadi sekilas bisa tampil tema sistem.
  // Upgrade: skrip inline di layout yang membaca localStorage sebelum paint.
  useEffect(() => {
    applyTheme(getTheme());
  }, []);

  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}
