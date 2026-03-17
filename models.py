from pydantic import BaseModel
from typing import List, Optional
from datetime import datetime

class Station(BaseModel):
    id: str
    name: str # e.g., "Chicago Ground Hub"
    zip_code: str
    coordinator_email: str

class ISP(BaseModel):
    id: str
    station_id: str
    legal_name: str
    dot_number: str
    subscription_status: str # active, inactive, past_due
    power_units: int
    physical_address: str
    
    # --- MERGED FORENSIC SCHEMA (Carrier-Guard) ---
    phone: Optional[str] = None
    mcs150_date: Optional[str] = None
    trust_score: int = 100
    risk_level: str = "LOW" # CRITICAL, HIGH, MODERATE, LOW
    risk_color: str = "#00FF00"
    recommendation: str = "MONITOR"
    forensic_summary: Optional[str] = None
    forensic_flags: List[str] = []
    
    has_virtual_office_risk: bool = False
    forensic_audit_locked: bool = True
    owner_email: Optional[str] = None

class Driver(BaseModel):
    id: str
    isp_id: str
    name: str
    cdl_number: Optional[str] = None
    medical_card_expiration: str # YYYY-MM-DD
    is_compliant: bool = True

class DriverCreate(BaseModel):
    name: str
    cdl_number: Optional[str] = None
    medical_card_expiration: str # YYYY-MM-DD

