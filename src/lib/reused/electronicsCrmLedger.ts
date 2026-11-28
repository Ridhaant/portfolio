// Reused & adapted directly from Ridhaant/Electronics-Crm-:
//  - backend/server.py (serialize_order balance, pay_status, age_days, days_left, is_due_passed)
//  - frontend/src/format.ts (formatINR, formatDate)
//  - frontend/src/mockData.ts (SEED_DEALERS, SEED_PRODUCTS, SEED_ORDERS shape)

export interface CrmPaymentRecord {
  id: string;
  amount: number;
  date: string;
  method: string;
  note: string;
}

export interface CrmLineItem {
  product_id: string;
  model: string;
  qty: number;
  rate: number;
  cost: number;
  amount: number;
}

export interface RawCrmOrder {
  id: string;
  kind: 'sale' | 'purchase';
  party_id: string;
  party_name: string;
  party_area: string;
  ref_no: string;
  credit_days: number;
  date: string;
  notes: string;
  items: CrmLineItem[];
  total: number;
  payments: CrmPaymentRecord[];
}

export type DerivedInvoiceState = RawCrmOrder & {
  amount_paid: number;
  balance: number;
  pay_status: 'unpaid' | 'partial' | 'cleared';
  age_days: number;
  due_date: string;
  days_left: number;
  is_due_passed: boolean;
  display_state: 'paid' | 'partial' | 'overdue';
};

// Direct TypeScript translation of backend/server.py :: serialize_order
export function serializeOrder(o: RawCrmOrder, referenceNowMs = Date.now()): DerivedInvoiceState {
  const payments = o.payments || [];
  const paid = Math.round(payments.reduce((acc, p) => acc + (Number(p.amount) || 0), 0) * 100) / 100;
  const total = Math.round((Number(o.total) || 0) * 100) / 100;
  const balance = Math.round((total - paid) * 100) / 100;

  let pay_status: 'unpaid' | 'partial' | 'cleared';
  if (paid <= 0) {
    pay_status = 'unpaid';
  } else if (balance > 0.5) {
    pay_status = 'partial';
  } else {
    pay_status = 'cleared';
  }

  const safeBalance = Math.max(0, balance);
  const credit_days = o.kind === 'sale' ? Number(o.credit_days || 15) : 0;
  const orderMs = new Date(o.date).getTime();
  const dueMs = orderMs + credit_days * 86400000;
  const days_left = Math.floor((dueMs - referenceNowMs) / 86400000);
  const age_days = safeBalance > 0.5 ? Math.max(0, Math.floor((referenceNowMs - orderMs) / 86400000)) : 0;
  const is_due_passed = days_left < 0 && safeBalance > 0.5;

  // Distinct UI display badge state reflecting exact overdue vs partial vs settled
  const display_state: 'paid' | 'partial' | 'overdue' =
    pay_status === 'cleared' ? 'paid' : is_due_passed ? 'overdue' : 'partial';

  return {
    ...o,
    amount_paid: paid,
    balance: safeBalance,
    pay_status,
    age_days,
    due_date: new Date(dueMs).toISOString(),
    days_left,
    is_due_passed,
    display_state,
  };
}

export function formatINR(n: number | undefined | null): string {
  if (n == null || Number.isNaN(n)) return '₹0';
  return '₹' + Math.round(n).toLocaleString('en-IN');
}

export function formatShortDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function createSeededInvoices(nowMs = Date.now()): RawCrmOrder[] {
  return [
    {
      id: 'so-portfolio-1',
      kind: 'sale',
      party_id: 'd1',
      party_name: 'Shree Samartha Electronics',
      party_area: 'Vikhroli (E), Mumbai',
      ref_no: 'INV-2026-001',
      credit_days: 15,
      // 22 days old with 15-day credit terms -> is_due_passed: true (-7 days remaining)
      date: new Date(nowMs - 22 * 86400000).toISOString(),
      notes: 'Dealer credit terms: 15 days net · Delivery via Chhota Hathi',
      items: [
        { product_id: 'p1', model: '32 Worldtech SM', qty: 2, rate: 10100, cost: 9200, amount: 20200 },
        { product_id: 'p5', model: '43 Worldtech SM', qty: 1, rate: 16100, cost: 14600, amount: 16100 },
      ],
      total: 36300,
      payments: [
        {
          id: 'pmt-seed-1',
          amount: 20000,
          date: new Date(nowMs - 19 * 86400000).toISOString(),
          method: 'Cash / NEFT',
          note: 'Initial tranche against delivery',
        },
      ],
    },
    {
      id: 'so-portfolio-2',
      kind: 'sale',
      party_id: 'd6',
      party_name: 'Sagar Electronics',
      party_area: 'Sane Guruji Rd, Mumbai',
      ref_no: 'INV-2026-004',
      credit_days: 15,
      date: new Date(nowMs - 8 * 86400000).toISOString(),
      notes: 'Within 15-day credit window · Part advance received',
      items: [
        { product_id: 'p9', model: '50 Worldtech Qled Webos', qty: 1, rate: 27800, cost: 25300, amount: 27800 },
        { product_id: 'p3', model: '32 Worldtech BT', qty: 2, rate: 11100, cost: 10100, amount: 22200 },
      ],
      total: 50000,
      payments: [
        {
          id: 'pmt-seed-2',
          amount: 25000,
          date: new Date(nowMs - 7 * 86400000).toISOString(),
          method: 'RTGS',
          note: '50% dispatch advance',
        },
      ],
    },
  ];
}
