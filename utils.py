import re
from datetime import datetime

def normalize_address(address: str) -> str:
    if not address:
        return ""
    # Lowercase, remove punctuation, remove extra whitespace
    addr = address.lower()
    addr = re.sub(r'[^\w\s]', ' ', addr)
    addr = " ".join(addr.split())
    # Remove suite/apt for basic address comparison
    addr = re.sub(r'\b(ste|suite|apt|apartment|unit|floor|fl|room|rm)\b.*', '', addr)
    return addr.strip()

def is_po_box(address: str) -> bool:
    if not address:
        return False
    addr = address.upper()
    # Check for PO Box variations
    patterns = [r'\bP\.?O\.?\s*BOX\b', r'\bPMB\b', r'\bP\s*O\s*BOX\b']
    return any(re.search(p, addr) for p in patterns)

def is_stale_data(mcs150_date_str: str) -> tuple[bool, int]:
    if not mcs150_date_str:
        return True, 999
    try:
        # Standard format on Safer is MM/DD/YYYY
        date_obj = datetime.strptime(mcs150_date_str, "%m/%d/%Y")
        days_old = (datetime.now() - date_obj).days
        months_old = int(days_old / 30)
        return months_old > 12, months_old
    except ValueError:
        return True, 999

def calculate_risk_assessment(score: int) -> tuple[str, str, str]:
    """
    Calculate risk level, color, and recommendation based on V5 Traffic Light Protocol.
    
    Returns: (risk_level, risk_color, recommendation)
    """
    if score <= 40:
        return ("CRITICAL", "#FF0000", "BLOCK_CARRIER")
    elif score <= 70:
        return ("HIGH", "#FFA500", "MANUAL_REVIEW")
    elif score <= 89:
        return ("MODERATE", "#FFFF00", "MONITOR")
    else:
        return ("LOW", "#00FF00", "APPROVE")
