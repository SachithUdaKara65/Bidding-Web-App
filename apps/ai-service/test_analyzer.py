from app.tender_analyzer.document_reader import extract_text_from_pdf


from app.tender_analyzer.analyzer import analyze_tender_document


file_path = "test_documents/TENDER.pdf"

raw_text = extract_text_from_pdf(file_path)

print("\n========== RAW EXTRACTED TEXT ==========")
print(raw_text)
result = analyze_tender_document(file_path)

print("========== COMPLETE TENDER ANALYSIS ==========")

print("\nTender Fields:")
for field, value in result["fields"].items():
    print(f"{field}: {value}")

print("\nRequirements:")
for requirement in result["requirements"]:
    print(f"\nType: {requirement['type']}")
    print(f"Importance: {requirement['importance']}")
    print(f"Description: {requirement['description']}")

print("\nSummary:")
print(result["summary"])

assert result["file_name"] == "TENDER.pdf"
assert isinstance(result["fields"], dict)
assert isinstance(result["requirements"], list)
assert result["summary"] != ""

print("\nComplete tender analyzer test passed!")
