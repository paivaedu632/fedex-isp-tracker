import os
import csv
import httpx
import time
from dotenv import load_dotenv

# Load env vars
load_dotenv(dotenv_path="/home/devop/projects/fedex-isp-tracker/.env")

SERP_API_KEY = os.getenv("SERP_API_KEY")
if not SERP_API_KEY:
    raise ValueError("SERP_API_KEY not found in .env")

def find_hub_phone_serpapi(city, state):
    """
    Tries to find the local FedEx Ground/Hub phone number using SerpApi and httpx.
    """
    if not city or not state:
        return None
    
    query = f"FedEx Ground terminal {city}, {state}"
    print(f"Searching for: {query}")
    
    url = "https://serpapi.com/search"
    params = {
        "engine": "google",
        "q": query,
        "api_key": SERP_API_KEY,
        "num": 1  # We only need the top result
    }
    
    try:
        with httpx.Client() as client:
            response = client.get(url, params=params)
            response.raise_for_status()
            data = response.json()
        
        # Check for local pack results (the map pack usually has the direct number)
        if "local_results" in data and len(data["local_results"]) > 0:
            local_result = data["local_results"][0]
            if "phone" in local_result:
                print(f"Found local phone: {local_result['phone']}")
                return local_result['phone']
        
        # Fallback to knowledge_graph
        if "knowledge_graph" in data:
            kg = data["knowledge_graph"]
            if "phone" in kg:
                print(f"Found KG phone: {kg['phone']}")
                return kg['phone']
                
        print(f"No local phone number found for {query}")
            
    except Exception as e:
        print(f"Error searching for {query}: {e}")
    
    return None

def main():
    base_path = "/home/devop/projects/fedex-isp-tracker"
    input_file = os.path.join(base_path, "apollo-contacts-export.csv")
    output_file = os.path.join(base_path, "apollo-contacts-enriched.csv")
    
    if not os.path.exists(input_file):
        print(f"Input file {input_file} not found.")
        return

    # Read the CSV
    with open(input_file, mode='r', encoding='utf-8') as f:
        reader = csv.DictReader(f)
        fieldnames = reader.fieldnames
        if 'Local Hub Phone' not in fieldnames:
            fieldnames.append('Local Hub Phone')
        
        rows = list(reader)

    print(f"Processing {len(rows)} contacts...")

    # Open output file for writing
    with open(output_file, mode='w', encoding='utf-8', newline='') as f:
        writer = csv.DictWriter(f, fieldnames=fieldnames)
        writer.writeheader()
        
        for i, row in enumerate(rows):
            # Using the individual's City/State from Apollo
            city = row.get('City')
            state = row.get('State')
            
            # Skip if we already have it (though in this version we are re-processing all since we read into list)
            # You could add logic here to resume
            
            phone = find_hub_phone_serpapi(city, state)
            row['Local Hub Phone'] = phone
            
            writer.writerow(row)
            
            # Rate limiting / polite delay
            time.sleep(0.5)
            
            if (i + 1) % 5 == 0:
                print(f"Processed {i + 1}/{len(rows)}...")

    print(f"Done! Enriched data saved to {output_file}")

if __name__ == "__main__":
    main()
