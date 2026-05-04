export type CampaignType = 'APARTAMENTO' | 'LOTEAMENTO';

export interface CustomField {
  name: string;
  label: string;
  type: 'text' | 'number' | 'select';
  required: boolean;
  options?: string[];
}

export interface Campaign {
  id: string;
  name: string;
  type: CampaignType;
  reservation_duration_minutes: number;
  custom_fields: CustomField[];
  created_at: string;
}

export type UnitStatus = 'available' | 'reserved' | 'sold' | 'blocked';

export type Unit = {
  id: string;
  campaign_id: string;
  identifier: string;
  quadra?: string | null;
  lote?: string | null;
  area?: number | null;
  valor_total?: number | null;
  status: 'available' | 'reserved' | 'sold' | 'blocked';
  custom_data?: Record<string, any> | null;
  reserved_by?: string | null;
  expires_at?: string | null;
  broker_name?: string | null;
  client_name?: string | null;
  created_at?: string;
};

export type ReservationStatus = 'active' | 'expired' | 'cancelled' | 'sold';

export interface Reservation {
  id: string;
  campaign_id: string;
  unit_id: string;
  unit_identifier: string;
  client_name: string;
  broker_name: string;
  status: ReservationStatus;
  expires_at: string;
  duration_minutes: number;
  created_at: string;
  updated_at: string;
}

export type LogAction = 'created' | 'cancelled' | 'renewed' | 'sold' | 'expired' | 'edited';

export interface ReservationLog {
  id: string;
  reservation_id: string;
  campaign_id: string;
  unit_identifier: string;
  action: LogAction;
  details: string;
  actor_name?: string | null;
  created_at: string;
} 