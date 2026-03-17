export interface ISP {
  id: string;
  station_id: string;
  legal_name: string;
  dot_number: string;
  subscription_status: "active" | "inactive" | "past_due";
  power_units: number;
  driver_fitness_score: number;
  physical_address: string;
  phone: string | null;
  mcs150_date: string | null;
  trust_score: number | null;
  risk_level: string;
  risk_color?: string;
  recommendation?: string;
  forensic_summary?: string;
  forensic_flags?: string[];
  has_virtual_office_risk: boolean | null;
  has_forensic_anomaly?: boolean;
  forensic_audit_locked?: boolean;
  created_at: string;
  updated_at: string;
}

export interface Station {
  id: string;
  name: string;
  zip_code: string;
  coordinator_email: string;
  hunt_status: "idle" | "running" | "done" | "failed";
}

export interface StationBilling {
  usage: number;
  limit: number;
  is_locked: boolean;
  subscription_status: string;
}

export type ForensicTier = "pro" | "enterprise";

export interface Driver {
  id: string;
  isp_id: string;
  name: string;
  cdl_number: string | null;
  medical_card_expiration: string;
  med_card_file_path: string | null;
  is_compliant: boolean;
  created_at: string;
}
