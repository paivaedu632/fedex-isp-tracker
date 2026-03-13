import re
import os
import googlemaps
from openai import OpenAI
from typing import List, Tuple

class ForensicAnalyzer:
    def __init__(self):
        self.google_key = os.getenv("GOOGLE_MAPS_KEY")
        self.openai_key = os.getenv("OPENAI_API_KEY")
        
        # Initialize clients (only if keys exist)
        self.gmaps = googlemaps.Client(key=self.google_key) if self.google_key else None
        self.ai = OpenAI(api_key=self.openai_key) if self.openai_key else None

    def generate_summary(self, dot_number: str, score: int, risk_level: str, flags: List[str], details: dict, months_stale: int = 0) -> str:
        """
        Generates a ruthless, fact-based 1-sentence verdict using the Risk Analyst prompt.
        """
        if not self.ai:
            # Fallback if AI not available
            if risk_level == 'CRITICAL':
                return f"{risk_level}: Carrier shows critical defects including {flags[0].replace('_', ' ').lower() if flags else 'investigation required'}."
            return f"{risk_level}: Carrier meets baseline compliance standards."

        try:
            # 1. EXTRACT THE KILL SHOTS (Hard Facts)
            kill_shots = []
            
            if "FORENSIC_GOOGLE_RISK_TYPE_DETECTED" in flags or "FORENSIC_LOCAL_RISK_MATCH" in flags or "FORENSIC_AI_ANOMALY_DETECTED" in flags:
                kill_shots.append("Virtual Office detected")
            
            if "RISK_SMALL_FLEET" in flags:
                power_units = details.get('power_units', 0)
                kill_shots.append(f"Fleet size: {power_units} trucks")
            
            if "RISK_STALE_DATA" in flags:
                mcs_date = details.get('mcs150_date', 'unknown')
                # Use the calculated months_stale instead of AI guessing
                kill_shots.append(f"No data update since {mcs_date} ({months_stale} months stale)")
            
            if "RISK_NOT_AUTHORIZED" in flags:
                kill_shots.append("Operating status: NOT AUTHORIZED")
            
            if "RISK_VIRTUAL_OFFICE" in flags:
                kill_shots.append("Physical address ≠ Mailing address")
            
            if "RISK_PO_BOX" in flags:
                kill_shots.append("Uses P.O. Box")
            
            evidence_str = "; ".join(kill_shots) if kill_shots else "No critical defects"
            
            # 2. THE RISK ANALYST PROMPT (Liability-Safe)
            prompt = f"""
ROLE: You are a Freight Risk Data Analyst.
TASK: Write a 1-sentence factual risk assessment for this carrier.

INPUT DATA:
- Carrier: {details.get('legal_name', 'Unknown')}
- Risk Level: {risk_level}
- EVIDENCE: {evidence_str}

RULES:
1. START with the risk level: "{risk_level}:"
2. CITE the specific evidence provided above AS OBSERVABLE FACTS.
3. DO NOT use inferential language like "operates", "is", or "has become".
4. USE factual language like "address flagged as", "data shows", "records indicate".
5. Maximum 25 words.
6. This is informational only - state what was detected, not what the carrier IS.

BAD EXAMPLE: "Carrier operates a Virtual Office and has compliance issues."
GOOD EXAMPLE: "CRITICAL: Address flagged as virtual office type; fleet size: 0 trucks; last FMCSA update: 11/07/2022 (38 months stale)."
"""
            
            response = self.ai.chat.completions.create(
                model="gpt-4o-mini",
                messages=[
                    {"role": "system", "content": "You are a freight risk analyst. Be specific and factual. Provide information, not decisions."},
                    {"role": "user", "content": prompt}
                ],
                max_tokens=60
            )
            return response.choices[0].message.content.strip()
        except Exception as e:
            print(f"Summary AI Error: {e}")
            return f"{risk_level}: Risk assessment completed. {len(flags)} defects detected."

    def analyze_address(self, address_str: str, power_units: int = 0) -> Tuple[List[str], int]:
        """
        Performs a 3-step forensic check on an address using Google Maps and OpenAI.
        Uses fleet size context to avoid false positives on legitimate large operations.
        """
        flags = []
        penalty = 0

        if not address_str or address_str == "None":
            return flags, 0

        # Step 1: Strict Regex (Fast Fail)
        # PO Box check (always risky)
        if re.search(r'(?i)(P\.?O\.?\s?BOX|POST\s?OFFICE\s?BOX)', address_str):
            flags.append("FORENSIC_LOCAL_RISK_MATCH")
            penalty += 25
        
        # Known virtual office hubs (always risky)
        elif re.search(r'(?i)(1312\s?17TH\s?ST|2018\s?156TH\s?AVE|8\s?THE\s?GREEN)', address_str):
            flags.append("FORENSIC_LOCAL_RISK_MATCH")
            penalty += 25
        
        # Suite/Unit check (ONLY for small fleets)
        # A 50-truck fleet can have "Suite A" - that's legitimate
        # A 1-truck "company" with "Suite 1400" is a ghost carrier
        elif power_units < 5 and re.search(r'(?i)(STE\s?\d+|SUITE\s?\d+|UNIT\s?\d+|#\s?\d{3,})', address_str):
            flags.append("FORENSIC_SUITE_SMALL_FLEET")
            penalty += 25

        # Step 2: Google Places Lookup (The Truth)
        if self.gmaps:
            try:
                # Search for the place - include 'name' to catch UPS/FedEx stores
                result = self.gmaps.find_place(input=address_str, input_type="textquery", fields=["types", "name", "formatted_address"])
                if result.get('candidates'):
                    candidate = result['candidates'][0]
                    types = candidate.get('types', [])
                    name = candidate.get('name', '').lower()
                    
                    # 1. UPS Store / FedEx Check (The "Name" Hack)
                    # Sometimes Google calls them "business_service" but the name reveals the truth
                    if "ups store" in name or "fedex office" in name or "shipping center" in name or "mail box" in name:
                        flags.append("FORENSIC_SHIPPING_STORE_MATCH")
                        penalty += 30  # High Confidence Hit
                    
                    # 2. The Type Check (Stricter - removed 'establishment' and 'finance')
                    # 'establishment' is too broad - everything is an establishment
                    risky_types = ['post_office', 'shipping_store'] 
                    if any(t in types for t in risky_types):
                        flags.append("FORENSIC_GOOGLE_RISK_TYPE_DETECTED")
                        penalty += 20
                        
                    # Specific confirmed virtual office check
                    if 'post_office' in types:
                        flags.append("FORENSIC_VIRTUAL_OFFICE_CONFIRMED")
                        penalty += 15
            except Exception as e:
                print(f"Google Maps Error: {e}")

        # Step 3: LLM Context Check (The Brain - gpt-4o-mini)
        if self.ai:
            try:
                response = self.ai.chat.completions.create(
                    model="gpt-4o-mini",
                    messages=[
                        {"role": "system", "content": "You are a freight fraud detection expert. Analyze the given address. Reply with ONLY 'RISK' if it looks like a virtual office, residential house being used as a fake office, or a UPS store. Reply 'SAFE' otherwise."},
                        {"role": "user", "content": f"Address: {address_str}"}
                    ],
                    max_tokens=5
                )
                assessment = response.choices[0].message.content.strip().upper()
                if "RISK" in assessment:
                    flags.append("FORENSIC_AI_ANOMALY_DETECTED")
                    penalty += 25
            except Exception as e:
                print(f"OpenAI Error: {e}")

        return flags, penalty
