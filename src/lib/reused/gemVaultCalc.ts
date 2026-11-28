// Reused & adapted from Gemstone schema and calculation logic in:
// Shreeji_Gems_Client_Delivery/frontend/src/types/gemstone.ts & gemstoneStorage.ts
import type { GemstoneTheme } from './Gemstone3D';

export interface SeededGemPacket {
  id: string;
  packet_number: string;
  box_name: string;
  particulars: string;
  shape: string;
  theme: GemstoneTheme;
  defaultWeight: number;
  weight: number;
  unit: 'cts' | 'g';
  defaultPieces: number;
  pieces: number;
  sale_rate_per_unit: number;
  purchase_rate_per_unit: number;
  cert_lab: string;
  origin: string;
  mm_size: string;
  hsn_code: string;
}

export const INITIAL_GEM_PACKETS: SeededGemPacket[] = [
  {
    id: 'pkt-em-042',
    packet_number: 'PKT-EM-042',
    box_name: 'Box 1',
    particulars: 'Emerald (Zambian)',
    shape: 'Emerald Cut',
    theme: 'emerald',
    defaultWeight: 4.25,
    weight: 4.25,
    unit: 'cts',
    defaultPieces: 2,
    pieces: 2,
    sale_rate_per_unit: 64000,
    purchase_rate_per_unit: 48500,
    cert_lab: 'GRS',
    origin: 'Zambia (Kagem)',
    mm_size: '8.4 x 6.2 x 4.1 mm',
    hsn_code: '7103',
  },
  {
    id: 'pkt-di-019',
    packet_number: 'PKT-DI-019',
    box_name: 'Box 2',
    particulars: 'Diamond Solitaire',
    shape: 'Oval',
    theme: 'diamond',
    defaultWeight: 1.52,
    weight: 1.52,
    unit: 'cts',
    defaultPieces: 1,
    pieces: 1,
    sale_rate_per_unit: 385000,
    purchase_rate_per_unit: 312000,
    cert_lab: 'GIA',
    origin: 'Botswana',
    mm_size: '8.9 x 6.1 x 3.8 mm',
    hsn_code: '7102',
  },
  {
    id: 'pkt-rb-088',
    packet_number: 'PKT-RB-088',
    box_name: 'Box 1',
    particulars: 'Ruby (Burmese Pigeon Blood)',
    shape: 'Cushion',
    theme: 'ruby',
    defaultWeight: 2.84,
    weight: 2.84,
    unit: 'cts',
    defaultPieces: 1,
    pieces: 1,
    sale_rate_per_unit: 92000,
    purchase_rate_per_unit: 71000,
    cert_lab: 'Gübelin',
    origin: 'Mogok, Myanmar',
    mm_size: '8.1 x 7.2 x 4.6 mm',
    hsn_code: '7103',
  },
  {
    id: 'pkt-sp-104',
    packet_number: 'PKT-SP-104',
    box_name: 'Box 2',
    particulars: 'Blue Sapphire (Ceylon)',
    shape: 'Oval',
    theme: 'sapphire',
    defaultWeight: 5.10,
    weight: 5.10,
    unit: 'cts',
    defaultPieces: 3,
    pieces: 3,
    sale_rate_per_unit: 54000,
    purchase_rate_per_unit: 41000,
    cert_lab: 'IGI',
    origin: 'Sri Lanka',
    mm_size: '9.0 x 7.0 x 4.4 mm',
    hsn_code: '7103',
  },
];

export function roundWeightCarats(val: number): number {
  const safe = Math.max(0.05, Math.min(250, Number.isFinite(val) ? val : 0));
  return Math.round(safe * 100) / 100;
}

export function calculatePacketValuation(pkt: SeededGemPacket) {
  const cleanWeight = roundWeightCarats(pkt.weight);
  const saleTotal = Math.round(cleanWeight * pkt.sale_rate_per_unit);
  const costTotal = Math.round(cleanWeight * pkt.purchase_rate_per_unit);
  const grossMargin = saleTotal - costTotal;
  const marginPct = saleTotal > 0 ? Math.round((grossMargin / saleTotal) * 1000) / 10 : 0;
  const perPieceAvgWeight = pkt.pieces > 0 ? Math.round((cleanWeight / pkt.pieces) * 100) / 100 : cleanWeight;

  return {
    cleanWeight,
    saleTotal,
    costTotal,
    grossMargin,
    marginPct,
    perPieceAvgWeight,
  };
}

export function formatInrWhole(n: number): string {
  return `₹${Math.round(n).toLocaleString('en-IN')}`;
}
