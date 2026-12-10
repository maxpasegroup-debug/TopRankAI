"use client";
import { EVA, activityState } from "../eva-companion";
import type { RobotContext } from "../eva-context";
export function EvaCompanion({
  context,
  speaking = false,
}: {
  context: RobotContext;
  speaking?: boolean;
}) {
  const state = activityState(context, speaking);
  return (
    <div className="c10-eva-companion">
      <EVA compact state={state} />
      <div className="c10-eva-presence">
        <strong>EVA</strong>
        <span>
          {speaking
            ? "Reading your question"
            : state === "idle"
              ? "Here with you"
              : state}
        </span>
      </div>
    </div>
  );
}
