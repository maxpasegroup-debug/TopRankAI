"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { adminPeriods } from "@/shared/report-periods";
import { StudioSelect } from "../app/StudioSelect";

export function Period({ path, days }: { path: string; days: number }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return <div className="report-period" aria-busy={pending}>
    <StudioSelect label="Date range" value={String(days)} options={adminPeriods} disabled={pending}
      onChange={value => {
        if (value !== String(days)) start(() => router.push(path + "?days=" + value, { scroll: false }));
      }} />
  </div>;
}
