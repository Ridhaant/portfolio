declare module './khetsetuDomain.mjs' {
  export const INDIAN_PIN_PATTERN: RegExp;
  export function hasIndianPinFormat(pin: string): boolean;
  export function unitPrice(listing: { pricePerKgInr: number }): string;
  export function money(n: number): string;
}

declare module './khetsetuCatalog.mjs' {
  export interface ProduceGroup {
    id: string;
    en: string;
    hi: string;
  }
  export interface ProduceItem {
    id: string;
    name: string;
    nameHi: string;
    group: string;
    category: string;
    varieties: string[];
    origins: string[];
    season: string;
    unit: 'kg' | 'quintal' | 'tonne' | 'crate' | 'box';
    typicalMoq: number;
    accent: string;
    image: string;
  }
  export const PRODUCE_GROUPS: readonly ProduceGroup[];
  export const SEASONS: readonly ProduceGroup[];
  export const produceCatalog: ProduceItem[];
  export function filterProduceCatalog(
    items: ProduceItem[],
    opts?: { group?: string; season?: string; search?: string },
  ): ProduceItem[];
}

declare module './khetsetuPilotStore.mjs' {
  export interface PilotSubmitResult {
    id: string;
    reference: string;
    status: string;
    createdAt: number;
  }

  export interface PilotReceipt {
    id: string;
    reference: string;
    kind: string;
    produce: string;
    quantity: number;
    unit: string;
    grade: string;
    pin: string;
    status: string;
    neededBy: string;
    frequency: string;
    createdAt: number;
    updatedAt: number;
    customerUpdate: string;
  }

  export interface StaticPilotStore {
    submit: (payload: Record<string, unknown>, idempotencyKey: string) => PilotSubmitResult;
    getReceipt: (id: string, secret: string) => PilotReceipt;
    withdrawReceipt: (id: string, secret: string) => { id: string; reference: string; status: string };
  }

  export function indiaToday(): string;
  export function createStaticPilotStore(storage?: Storage, clock?: () => number): StaticPilotStore;
}
