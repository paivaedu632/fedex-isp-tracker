import re
import os
from datetime import datetime
import googlemaps
from openai import OpenAI
from typing import List, Tuple, Dict

class ForensicAnalyzer:
    def __init__(self):
        self.google_key = os.getenv("GOOGLE_MAPS_KEY")
        self.openai_key = os.getenv("OPENAI_API_KEY")
        
        # Initialize clients (only if keys exist)
        self.gmaps = googlemaps.Client(key=self.google_key) if self.google_key else None
        self.ai = OpenAI(api_key=self.openai_key) if self.openai_key else None

    def generate_summary(self, dot_number: str, score: int, risk_level: str, findings: List[Dict], details: dict, months_stale: int = 0) -> str:
        """
        Generates a ruthless, fact-based 1-sentence verdict using the Risk Analyst prompt.
        """
        if not self.ai:
            # Fallback if AI not available
            if risk_level == 'CRITICAL':
                primary_finding = findings[0].get("flag", "investigation required").replace('_', ' ').lower() if findings else "investigation required"
                return f"{risk_level}: Carrier shows critical defects including {primary_finding}."
            return f"{risk_level}: Carrier meets baseline compliance standards."

        try:
            # 1. EXTRACT THE KILL SHOTS (Sourced Facts)
            kill_shots = []
            for item in findings:
                kill_shots.append(item.get('evidence', item.get('flag')))

            evidence_str = "; ".join(kill_shots) if kill_shots else "All standard compliance markers within expected range."
            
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

    def analyze_address(self, address_str: str, power_units: int = 0) -> Tuple[List[Dict], int]:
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
            flags.append({
                "flag": "VIRTUAL_OFFICE_RISK",
                "evidence": f"Address contains restricted PO Box marker: '{address_str}'"
            })
            penalty += 25
        
        # Known virtual office hubs
        elif re.search(r'(?i)(1312\s?17TH\s?ST|2018\s?156TH\s?AVE|8\s?THE\s?GREEN)', address_str):
            flags.append({
                "flag": "VIRTUAL_OFFICE_RISK",
                "evidence": f"Address matches High-Density Virtual Hub Registry (Known shell location: '{address_str}'). High probability of Brokerage Leech behavior."
            })
            penalty += 25
        
        # Suite/Unit check for small fleets
        elif power_units < 5 and re.search(r'(?i)(STE\s?\d+|SUITE\s?\d+|UNIT\s?\d+|#\s?\d{3,})', address_str):
            flags.append({
                "flag": "VIRTUAL_OFFICE_RISK",
                "evidence": f"Incompatible scale: {power_units}-truck fleet registered at high-rise suite/unit ('{address_str}')"
            })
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
                        flags.append({
                            "flag": "VIRTUAL_OFFICE_RISK",
                            "evidence": f"Google Places match: Retail shipping outlet ('{name}') detected at physical address."
                        })
                        penalty += 30
                    
                    risky_types = ['post_office', 'shipping_store'] 
                    if any(t in types for t in risky_types):
                        flags.append({
                            "flag": "ZONING_ANOMALY",
                            "evidence": f"Zoning Anomaly: Physical address typed as '{types[0]}' by Google Geolocation Engine."
                        })
                        penalty += 20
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
                    flags.append({
                        "flag": "FORENSIC_AI_ANOMALY_DETECTED",
                        "evidence": f"AI Behavioral Analysis: Pattern matches high-liability shell company structure."
                    })
                    penalty += 25
            except Exception as e:
                print(f"OpenAI Error: {e}")

        return flags, penalty

    def analyze_assets(self, details: dict) -> Tuple[List[Dict], int]:
        """
        Adversarial check for asset-based compliance (The Broker Hunter).
        """
        findings = []
        penalty = 0
        
        power_units = details.get('power_units', 0)
        status = details.get('operating_status', 'UNKNOWN')
        fitness = details.get('driver_fitness_score')

        # 1. THE BROKER KILL SHOT
        if power_units == 0:
            findings.append({
                "flag": "RISK_ZERO_ASSETS",
                "evidence": f"Asset Mismatch: Entity reports 0 Power Units while operating as an asset-based carrier."
            })
            penalty += 55
        
        # 2. STATUS CHECK
        if status != "AUTHORIZED":
            findings.append({
                "flag": "RISK_NOT_AUTHORIZED",
                "evidence": f"Regulatory Breach: FMCSA Operating Status is currently '{status}' (Required: AUTHORIZED)."
            })
            penalty += 75
            
        # 3. DRIVER FITNESS
        if fitness and fitness > 80:
            findings.append({
                "flag": "RISK_DRIVER_FITNESS_FAIL",
                "evidence": f"Compliance Failure: Driver Fitness BASIC percentile is {fitness}% (Critical Threshold: 80%)."
            })
            penalty += 35

        # 4. STALE DATA CHECK (Zombie Carrier Detection)
        mcs_date_str = details.get('mcs150_date')
        if mcs_date_str:
            try:
                mcs_date = datetime.strptime(mcs_date_str, "%m/%d/%Y")
                months_old = (datetime.now() - mcs_date).days // 30
                if months_old > 24:
                    findings.append({
                        "flag": "RISK_STALE_DATA",
                        "evidence": f"Zombie Carrier Detection: MCS-150 data is {months_old} months stale (Last updated: {mcs_date_str}). High Shell Probability."
                    })
                    penalty += 30
            except Exception:
                pass
            
        return findings, penalty
