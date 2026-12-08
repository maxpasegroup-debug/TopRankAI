import type { ReactNode } from "react";

export function Motion({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return <div className={`rank ${className}`}>{children}</div>;
}
