import { coachingRequest } from "@/server/platform/coaching";
import type { Discovery } from "@/server/platform/discovery";
import { CoachingText } from "./CoachingText";

export function CoachingLine({state,fallback}:{state:Discovery;fallback:string}) {
  const input=coachingRequest(state);
  if(!input) return <>{fallback}</>;
  if(input.cached?.insight) return <><strong>EVA AI · </strong>{input.cached.insight}</>;
  return <CoachingText key={input.fingerprint} scope={state.scope} fingerprint={input.fingerprint} fallback={fallback}/>;
}
