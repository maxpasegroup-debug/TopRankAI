"use client";
import { useId, useState, type ReactNode } from "react";
import { Icon } from "../Icon";
export function WalletActivityDisclosure({
  children,
}: {
  children: ReactNode;
}) {
  const [expanded, setExpanded] = useState(false);
  const panel = useId();
  return (
    <section className="wallet-history wallet-usage">
      <button
        type="button"
        className="wallet-usage-toggle"
        aria-expanded={expanded}
        aria-controls={panel}
        onClick={() => setExpanded((value) => !value)}
      >
        This month's AI activity <Icon name="chevron-down" size={18} />
      </button>
      <div id={panel} hidden={!expanded}>
        {children}
      </div>
    </section>
  );
}
