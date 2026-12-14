import { TableDevice, LightState } from "./interface";

declare global {
  // eslint-disable-next-line no-var
  var __deviceSimulator: Map<string, LightState> | undefined;
}

const lightStates: Map<string, LightState> =
  global.__deviceSimulator ?? new Map<string, LightState>();

if (!global.__deviceSimulator) {
  global.__deviceSimulator = lightStates;
}

// SSE broadcaster will be injected to avoid circular imports
let sseNotify: ((tableId: string, lightState: LightState) => void) | null = null;

export function setSSENotifier(fn: (tableId: string, lightState: LightState) => void) {
  sseNotify = fn;
}

export const simulatorDevice: TableDevice = {
  async setLight(tableId: string, state: "ON" | "BLINK" | "OFF") {
    lightStates.set(tableId, state);
    sseNotify?.(tableId, state);
  },

  async getState(tableId: string): Promise<LightState> {
    return lightStates.get(tableId) ?? "UNKNOWN";
  },
};
