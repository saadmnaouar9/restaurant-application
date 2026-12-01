import { EventEmitter } from "node:events";
const g = globalThis as unknown as { rfBus?: EventEmitter };
export const bus = g.rfBus ?? new EventEmitter();
bus.setMaxListeners(200);
g.rfBus = bus;
export const emit = (restaurantId: string, kind: string, id?: string) => bus.emit("evt", { restaurantId, kind, id });
