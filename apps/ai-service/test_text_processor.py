
from app.tender_analyzer.text_processor import (
    clean_document_text,
    split_text_into_chunks,
)


# Test 1: Text cleaning

raw_text = """
Tender Title:     IT Infrastructure


Organization:    ABC Organization


Budget:     LKR 5,000,000
"""

cleaned_text = clean_document_text(raw_text)

print("========== CLEANED TEXT ==========")
print(cleaned_text)

assert "Tender Title: IT Infrastructure" in cleaned_text
assert "Organization: ABC Organization" in cleaned_text
assert "\n\n\n" not in cleaned_text

print("\nText cleaning successful!")


# Test 2: Text chunking

sample_text = (
    "Eligibility Requirements: Vendors must have "
    "at least three years of experience.\n"
    "Technical Requirements: Vendors must provide "
    "network installation services.\n"
    "Financial Requirements: Vendors must submit "
    "financial statements."
)

chunks = split_text_into_chunks(
    sample_text,
    chunk_size=100,
    overlap=20
)

print("\n========== TEXT CHUNKS ==========")

for index, chunk in enumerate(chunks, start=1):
    print(f"\nChunk {index}:")
    print(chunk)

assert len(chunks) > 1
assert all(len(chunk) <= 100 for chunk in chunks)

print("\nText chunking successful!")

print("\nAll text processor tests passed!")
