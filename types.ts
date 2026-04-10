export type TabType = 'FABRICA' | 'BARRACA';
export type SubTabFactory = 'GASTOS' | 'VENDAS';
export type SubTabStall = 'MERCADORIAS' | 'GASTOS' | 'VENDAS';

export type PaymentMethod = 'A_VISTA' | 'A_PRAZO' | 'N/A';

export interface Transaction {
  id: string;
  date: string; // ISO String
  category: 'FABRICA' | 'BARRACA';
  subCategory: SubTabFactory | SubTabStall;
  item: string;
  value: number; // Monetary value (Total calculated for Stall Sales)
  quantity?: number; // For merchandise/sales count (Sold count for Stall)
  paymentMethod?: PaymentMethod;
  notes?: string;
  
  // New fields for Stall Logic
  initialStock?: number; // Qtd Levou
  leftoverStock?: number; // Qtd Sobrou
  unitPrice?: number; // Valor Unitário
}

export interface PeriodTotals {
  daily: number;
  weekly: number;
  monthly: number;
}