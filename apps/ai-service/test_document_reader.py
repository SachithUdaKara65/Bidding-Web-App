
from pathlib import Path

import pymupdf
from docx import Document

from app.tender_analyzer.document_reader import (
    extract_text_from_pdf,
    extract_text_from_docx,
)


# Create a folder for test documents
test_folder = Path("test_documents")
test_folder.mkdir(exist_ok=True)


# --------------------------------
# 1. Create a sample PDF
# --------------------------------

pdf_path = test_folder / "sample_tender.pdf"

pdf = pymupdf.open()
page = pdf.new_page()

page.insert_text(
    (50, 80),
    "Tender Title: IT Infrastructure Development\n"
    "Organization: ABC Organization\n"
    "Budget: LKR 5,000,000\n"
    "Closing Date: 30 December 2026",
    fontsize=12,
)

pdf.save(pdf_path)
pdf.close()


# --------------------------------
# 2. Create a sample DOCX
# --------------------------------

docx_path = test_folder / "sample_tender.docx"

document = Document()

document.add_heading("Tender Document", level=1)

document.add_paragraph(
    "Tender Title: IT Infrastructure Development"
)

document.add_paragraph(
    "Organization: ABC Organization"
)

document.add_paragraph(
    "Budget: LKR 5,000,000"
)

# Add a table
table = document.add_table(rows=1, cols=2)

table.rows[0].cells[0].text = "Requirement"
table.rows[0].cells[1].text = "Details"

row = table.add_row()

row.cells[0].text = "Experience"
row.cells[1].text = "Minimum 3 years"

document.save(docx_path)


# --------------------------------
# 3. Test PDF extraction
# --------------------------------

print("\n========== PDF EXTRACTION ==========")

pdf_text = extract_text_from_pdf(str(pdf_path))

print(pdf_text)

assert "IT Infrastructure Development" in pdf_text
assert "5,000,000" in pdf_text

print("\nPDF extraction successful!")


# --------------------------------
# 4. Test DOCX extraction
# --------------------------------

print("\n========== DOCX EXTRACTION ==========")

docx_text = extract_text_from_docx(str(docx_path))

print(docx_text)

assert "IT Infrastructure Development" in docx_text
assert "Minimum 3 years" in docx_text

print("\nDOCX extraction successful!")


print("\nAll document reader tests passed!")
