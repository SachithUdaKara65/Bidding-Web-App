
from pathlib import Path

from app.tender_analyzer.document_reader import (
    extract_text_from_pdf,
    extract_text_from_docx,
)

from app.tender_analyzer.text_processor import (
    clean_document_text,
)

from app.tender_analyzer.field_extractor import (
    extract_tender_fields,
)

from app.tender_analyzer.requirement_extractor import (
    extract_requirements,
)

from app.tender_analyzer.summarizer import (
    generate_structured_summary,
    extract_tender_overview,
)


def analyze_tender_document(file_path: str) -> dict:
    """
    Run the complete tender analysis pipeline
    for a PDF or DOCX document.
    """

    path = Path(file_path)

    if not path.exists():
        raise FileNotFoundError("Tender document not found")

    extension = path.suffix.lower()

    if extension == ".pdf":
        extracted_text = extract_text_from_pdf(file_path)

    elif extension == ".docx":
        extracted_text = extract_text_from_docx(file_path)

    else:
        raise ValueError("Only PDF and DOCX files are supported")
    
    cleaned_text = clean_document_text(extracted_text)

    print("\n========== CLEANED TEXT ==========")
    print(cleaned_text)

    fields = extract_tender_fields(cleaned_text)

    requirements = extract_requirements(cleaned_text)

    overview = extract_tender_overview(cleaned_text)

    summary = generate_structured_summary(
        fields,
        requirements,
        overview,
    )

    return {
        "file_name": path.name,
        "fields": fields,
        "requirements": requirements,
        "summary": summary,
    }
