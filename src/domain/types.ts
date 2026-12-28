export type CurrencyCode = 'USD' | 'EUR' | 'GBP' | 'INR' | 'JPY' | 'CAD' | 'AUD';

export interface CurrencyConfig {
  code: CurrencyCode;
  symbol: string;
  name: string;
  decimals: number;
  locale: string;
}

export type FieldType = 'text' | 'number' | 'date' | 'dropdown';

export type ConditionOperator = 'equals' | 'not_equals' | 'contains' | 'gt' | 'lt';

export interface FieldCondition {
  sourceFieldId: string;
  operator: ConditionOperator;
  value: string;
}

export interface CustomFieldSchema {
  id: string;
  label: string;
  type: FieldType;
  required: boolean;
  options?: string[];
  order: number;
  condition?: FieldCondition | null;
}

export interface Member {
  id: string;
  name: string;
}

export type SplitMode = 'equal' | 'percentage' | 'exact';

export interface ExpenseSplit {
  memberId: string;
  amountCents: number;
  percentageBps?: number; // 10000 = 100.00%
}

export interface Expense {
  id: string;
  title: string;
  amountCents: number;
  payerId: string;
  memberIds: string[];
  splitMode: SplitMode;
  splits: ExpenseSplit[];
  customValues: Record<string, string | number>;
  createdAt: number;
}

export interface MemberBalance {
  memberId: string;
  memberName: string;
  paidCents: number;
  owedCents: number;
  netCents: number;
}

export interface SettlementTransfer {
  fromMemberId: string;
  toMemberId: string;
  amountCents: number;
}

export type AppTab = 'expenses' | 'builder' | 'balances';

export type SortDirection = 'asc' | 'desc' | null;

export interface SortConfig {
  columnId: string;
  direction: SortDirection;
}
