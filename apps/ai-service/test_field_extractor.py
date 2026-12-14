
from app.tender_analyzer.field_extractor import extract_tender_fields


sample_text = """
Tender Title: IT Infrastructure Development
Organization: ABC Organization
Reference Number: ABC/IT/2026/001
Budget: LKR 5,000,000
Closing Date: 30 December 2026
"""

result = extract_tender_fields(sample_text)

print("========== EXTRACTED TENDER FIELDS ==========")

for field, value in result.items():
    print(f"{field}: {value}")

assert result["title"] == "IT Infrastructure Development"
assert result["organization"] == "ABC Organization"
assert result["reference_number"] == "ABC/IT/2026/001"
assert result["budget"] == "LKR 5,000,000"
assert result["closing_date"] == "30 December 2026"

print("\nAll field extraction tests passed!")
