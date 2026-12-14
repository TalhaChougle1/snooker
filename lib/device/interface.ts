export type LightState = "ON" | "BLINK" | "OFF" | "UNKNOWN";

export interface TableDevice {
  setLight(tableId: string, state: "ON" | "BLINK" | "OFF"): Promise<void>;
  getState(tableId: string): Promise<LightState>;
}
