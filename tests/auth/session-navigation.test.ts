import { describe, expect, it, vi } from "vitest";
import { observeViewerSession } from "@/components/platform/session-navigation";

function setup() {
  const environment = { window: new EventTarget(), document: Object.assign(new EventTarget(), { visibilityState: "visible" }), fetch: vi.fn<typeof fetch>() };
  const update = vi.fn();
  return { environment, update };
}
function response(viewer: unknown) { return Response.json({ data: { viewer } }); }

describe("public session refresh events", () => {
  it("removes a stale signed-in viewer after a focused tab discovers logout", async () => {
    const { environment, update } = setup();
    environment.fetch.mockResolvedValueOnce(response({ role: "CANDIDATE" })).mockResolvedValueOnce(response(null));
    const stop = observeViewerSession(update, environment);
    await vi.waitFor(() => expect(update).toHaveBeenLastCalledWith({ role: "CANDIDATE" }));
    environment.window.dispatchEvent(new Event("focus"));
    await vi.waitFor(() => expect(update).toHaveBeenLastCalledWith(null));
    expect(environment.fetch).toHaveBeenLastCalledWith("/api/auth/viewer", expect.objectContaining({ credentials: "same-origin", cache: "no-store", signal: expect.any(AbortSignal) }));
    stop();
  });

  it("rechecks history restoration and visibility without polling a hidden tab", async () => {
    const { environment, update } = setup();
    environment.fetch.mockImplementation(async () => response(null));
    const stop = observeViewerSession(update, environment);
    await vi.waitFor(() => expect(update).toHaveBeenCalledTimes(1));
    environment.window.dispatchEvent(new Event("pageshow"));
    await vi.waitFor(() => expect(update).toHaveBeenCalledTimes(2));
    environment.document.visibilityState = "hidden";
    environment.document.dispatchEvent(new Event("visibilitychange"));
    expect(environment.fetch).toHaveBeenCalledTimes(2);
    environment.document.visibilityState = "visible";
    environment.document.dispatchEvent(new Event("visibilitychange"));
    await vi.waitFor(() => expect(update).toHaveBeenCalledTimes(3));
    stop();
  });

  it("does not let an older signed-in response overwrite the newer logged-out result", async () => {
    const { environment, update } = setup();
    let finishOlder!: (value: Response) => void;
    environment.fetch.mockImplementationOnce(() => new Promise(resolve => { finishOlder = resolve; })).mockResolvedValueOnce(response(null));
    const stop = observeViewerSession(update, environment);
    environment.window.dispatchEvent(new Event("focus"));
    await vi.waitFor(() => expect(update).toHaveBeenCalledWith(null));
    finishOlder(response({ role: "CANDIDATE" }));
    await new Promise(resolve => setTimeout(resolve, 0));
    expect(update).toHaveBeenCalledTimes(1);
    stop();
  });

  it("retains the last known session during temporary failures or malformed responses", async () => {
    const { environment, update } = setup();
    environment.fetch.mockResolvedValueOnce(new Response(null, { status: 503 })).mockRejectedValueOnce(new TypeError("Offline")).mockResolvedValueOnce(Response.json({}));
    const stop = observeViewerSession(update, environment);
    await new Promise(resolve => setTimeout(resolve, 0));
    environment.window.dispatchEvent(new Event("focus"));
    await new Promise(resolve => setTimeout(resolve, 0));
    environment.window.dispatchEvent(new Event("pageshow"));
    await new Promise(resolve => setTimeout(resolve, 0));
    expect(update).not.toHaveBeenCalled();
    stop();
  });

  it("aborts pending work and removes event handlers when navigation unmounts", async () => {
    const { environment, update } = setup();
    let finish!: (value: Response) => void;
    environment.fetch.mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }));
    const stop = observeViewerSession(update, environment);
    const signal = environment.fetch.mock.calls[0][1]?.signal;
    stop();
    expect(signal?.aborted).toBe(true);
    environment.window.dispatchEvent(new Event("focus"));
    environment.window.dispatchEvent(new Event("pageshow"));
    environment.document.dispatchEvent(new Event("visibilitychange"));
    finish(response({ role: "CANDIDATE" }));
    await new Promise(resolve => setTimeout(resolve, 0));
    expect(environment.fetch).toHaveBeenCalledTimes(1);
    expect(update).not.toHaveBeenCalled();
  });
});
