
from pathlib import Path

import pymupdf
from docx import Document


def extract_text_from_pdf(file_path: str) -> str:
    """Extract text from a PDF document."""

    pdf_path = Path(file_path)

    if not pdf_path.exists():
        raise FileNotFoundError("PDF file not found")

    if pdf_path.suffix.lower() != ".pdf":
        raise ValueError("File must be a PDF")

    extracted_text = []

    with pymupdf.open(pdf_path) as pdf:
        for page_number, page in enumerate(pdf, start=1):
            page_text = page.get_text()

            if page_text.strip():
                extracted_text.append(
                    f"\n--- Page {page_number} ---\n{page_text}"
                )

    return "\n".join(extracted_text).strip()


def extract_text_from_docx(file_path: str) -> str:
    """Extract text from a DOCX document."""

    docx_path = Path(file_path)

    if not docx_path.exists():
        raise FileNotFoundError("DOCX file not found")

    if docx_path.suffix.lower() != ".docx":
        raise ValueError("File must be a DOCX")

    document = Document(docx_path)

    extracted_text = []

    # Extract paragraphs
    for paragraph in document.paragraphs:
        if paragraph.text.strip():
            extracted_text.append(paragraph.text)

    # Extract table contents
    for table in document.tables:
        for row in table.rows:
            row_text = [
                cell.text.strip() for cell in row.cells
            ]

            extracted_text.append(" | ".join(row_text))

    return "\n".join(extracted_text).strip()
