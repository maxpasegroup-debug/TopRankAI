"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { evolutionPeriods } from "@/shared/evolution";
import { StudioSelect } from "./StudioSelect";

export function EvolutionPeriod({ days }: { days: number }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return <div className="evolution-period">
    <StudioSelect label="Date range" value={String(days)} options={evolutionPeriods} disabled={pending}
      onChange={value => { if (value !== String(days)) start(() => router.push("/app/evolution?period=" + value, { scroll: false })); }} />
  </div>;
}
