import os
import base64
from openai import OpenAI
from typing import Optional, Dict
import json

class OCRScanner:
    def __init__(self):
        self.client = OpenAI(api_key=os.getenv("OPENAI_API_KEY"))

    def encode_image(self, image_path: str) -> str:
        with open(image_path, "rb") as image_file:
            return base64.b64encode(image_file.read()).decode("utf-8")

    async def scan_medical_card(self, image_path: str) -> Optional[Dict]:
        """
        Uses GPT-4o-mini to extract structured data from a DOT Medical Card.
        Cost: ~$0.00005 per card.
        """
        base64_image = self.encode_image(image_path)

        prompt = """
        ROLE: Specialized DOT Medical Compliance Auditor.
        TASK: Extract information from this DOT Medical Examiner's Certificate (Medical Card).
        
        EXTRACT:
        1. Driver's Full Name
        2. CDL Number (if present)
        3. Medical Examiner's Certificate Expiration Date (Format: YYYY-MM-DD)
        4. Is the document legible and authentic-looking? (Boolean)
        
        OUTPUT FORMAT: Valid JSON only.
        Example:
        {
          "driver_name": "JOHN DOE",
          "cdl_number": "123456789",
          "expiration_date": "2026-12-31",
          "is_valid": true,
          "confidence_notes": "All fields clear and matching official format."
        }
        """

        try:
            response = self.client.chat.completions.create(
                model="gpt-4o-mini",
                messages=[
                    {
                        "role": "user",
                        "content": [
                            {"type": "text", "text": prompt},
                            {
                                "type": "image_url",
                                "image_url": {
                                    "url": f"data:image/jpeg;base64,{base64_image}"
                                },
                            },
                        ],
                    }
                ],
                max_tokens=300,
                response_format={ "type": "json_object" }
            )
            
            result = json.loads(response.choices[0].message.content)
            return result
        except Exception as e:
            print(f"OCR FAILED: {e}")
            return None
