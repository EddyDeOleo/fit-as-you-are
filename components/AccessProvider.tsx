"use client";

import { createContext, useContext, useEffect, useState } from "react";
import type { ReactNode } from "react";

type AccessContextValue = {
  unlocked: boolean;
  markUnlocked: () => void;
};

const AccessContext = createContext<AccessContextValue>({
  unlocked: false,
  markUnlocked: () => {},
});

/**
 * Shares the judge-access unlock state between the header trigger and the
 * try-on studio. On mount it probes the httpOnly cookie set by /api/access.
 */
export function AccessProvider({ children }: { children: ReactNode }) {
  const [unlocked, setUnlocked] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/access")
      .then((res) => res.json())
      .then((data: { unlocked?: boolean }) => {
        if (!cancelled && data.unlocked) setUnlocked(true);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <AccessContext.Provider value={{ unlocked, markUnlocked: () => setUnlocked(true) }}>
      {children}
    </AccessContext.Provider>
  );
}

export function useAccess() {
  return useContext(AccessContext);
}
