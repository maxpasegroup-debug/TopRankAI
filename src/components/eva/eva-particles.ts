import type { RobotContext } from "./eva-context";
import type { EvaQuality } from "./eva-performance";

/** Visual geometry only; no student answers or provider calls enter the renderer. */
export function evaParticleData(quality: EvaQuality) {
  const rows = quality === "balanced" ? 64 : 40;
  const columns = quality === "balanced" ? 112 : 72;
  const dust = quality === "balanced" ? 1850 : 700;
  const data = new Float32Array(((rows - 1) * columns + dust) * 4);
  let seed = 13873, offset = 0;
  const random = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  for (let row = 1; row < rows; row++) for (let col = 0; col < columns; col++) {
    data.set([(row + (random() - .5) * .16) / rows * Math.PI, (col + (random() - .5) * .15) / columns * Math.PI * 2, random(), 0], offset); offset += 4;
  }
  for (let i = 0; i < dust; i++) { data.set([random() * Math.PI * 2, (random() - .5) * .23, random(), 1], offset); offset += 4; }
  return data;
}

export function evaParticleMood(context: RobotContext, speaking: boolean) {
  const preparing = context.phase === "loading" || context.phase === "preparing" || context.phase === "submitting";
  const status = context.phase === "preparing" ? "Preparing your next questions" : context.phase === "submitting" ? "Preparing your Career Passport" : context.phase === "loading" ? "Opening your exploration" : context.phase === "saving" ? "Saving your progress" : context.phase === "error" ? "Let's try again" : context.phase === "complete" ? "Exploration complete" : context.phase === "between" || context.phase === "section" ? "Whenever you're ready" : context.phase === "question" ? speaking ? "EVA is asking" : "Take your time" : "Here with you";
  return { status, activity: speaking ? 1 : preparing ? .5 : 0, speed: preparing ? 1.65 : 1 };
}
