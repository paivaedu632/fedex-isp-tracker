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
    driver_fitness_score: Optional[int] = None # The Kill Shot metric
    has_virtual_office_risk: bool = False

class Driver(BaseModel):
    id: str
    isp_id: str
    name: str
    cdl_number: Optional[str] = None
    medical_card_expiration: str # YYYY-MM-DD
    is_compliant: bool = True

