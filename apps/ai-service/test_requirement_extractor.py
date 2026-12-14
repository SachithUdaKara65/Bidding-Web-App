
from app.tender_analyzer.requirement_extractor import extract_requirements


sample_text = """
Eligibility Requirements:
Vendors must have at least three years of experience.

Technical Requirements:
Vendors must provide network installation services.

Financial Requirements:
Vendors must submit audited financial statements.

Additional conditions:
The supplier must provide a valid business registration certificate.
"""


result = extract_requirements(sample_text)

print("========== EXTRACTED REQUIREMENTS ==========")

# Check that headings are not extracted
for requirement in result:
    print(f"\nType: {requirement['type']}")
    print(f"Description: {requirement['description']}")

# Check that all four categories are detected
detected_types = {item["type"] for item in result}

assert "eligibility" in detected_types
assert "technical" in detected_types
assert "financial" in detected_types
assert "documents" in detected_types

print("\nAll requirement extraction tests passed!")

from app.tender_analyzer.requirement_extractor import (
    classify_requirement_importance,
)

print("\n========== IMPORTANCE CLASSIFICATION ==========")

test_cases = [
    ("Vendors must submit audited financial statements.", "mandatory"),
    ("Vendors may submit additional project references.", "optional"),
    ("Submission of project details.", "unclear"),
]

for sentence, expected in test_cases:
    result = classify_requirement_importance(sentence)

    print(f"{sentence} -> {result}")

    assert result == expected

print("\nAll importance classification tests passed!")