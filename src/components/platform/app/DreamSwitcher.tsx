"use client";
import { useTransition } from "react";
import { setCurrentDream } from "@/server/actions/studio-dreams";
import { toast } from "../AppToaster";
import { StudioSelect } from "./StudioSelect";
export function DreamSwitcher({
  value,
  options,
}: {
  value: string;
  options: { value: string; label: string }[];
}) {
  const [pending, start] = useTransition();
  return (
    <StudioSelect
      label="Current dream"
      value={value}
      options={options}
      disabled={pending}
      onChange={(code) => {
        if (code === value) return;
        start(async () => {
          const id = toast.loading("Switching dream…");
          try {
            const result = await setCurrentDream(code);
            if (result.ok) toast.success(result.message, { id });
            else toast.error(result.message, { id });
          } catch {
            toast.error("Could not switch dreams. Please try again.", { id });
          }
        });
      }}
    />
  );
}
