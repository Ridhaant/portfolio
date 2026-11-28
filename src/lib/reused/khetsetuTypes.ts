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
