
import re


def extract_tender_fields(text: str) -> dict:
    """
    Extract basic tender information from document text.
    """

    fields = {
        "title": None,
        "organization": None,
        "reference_number": None,
        "budget": None,
        "closing_date": None,
    }

    patterns = {
        "title": r"Tender Title\s*:\s*(.+)",
        "organization": r"Organization\s*:\s*(.+)",
        "reference_number": r"(?:Tender\s+)?Reference(?:\s+Number)?\s*:\s*(.+)",        "budget": r"Budget\s*:\s*(.+)",
        "closing_date": r"Closing Date\s*:\s*(.+)",
    }

    for field, pattern in patterns.items():
        match = re.search(pattern, text, re.IGNORECASE)

        if match:
            fields[field] = match.group(1).strip()

    return fields
