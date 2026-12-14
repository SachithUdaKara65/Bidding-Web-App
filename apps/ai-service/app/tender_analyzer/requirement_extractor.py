
import re


REQUIREMENT_KEYWORDS = {
    "eligibility": [
        "experience", "registered", "registration", "license",
        "licence", "qualified", "certified", "eligibility",
        "years of experience",
    ],
    "technical": [
        "experience", "technical", "equipment", "specification",
        "installation", "maintenance", "software", "hardware",
        "services", "system", "network", "switches", "routers",
        "cables", "gigabit ethernet", "warranty",
        "technical support", "support", "supply",
    ],
    "financial": [
        "financial", "turnover", "audited", "bank statement",
        "financial statement", "revenue", "bid security",
    ],
}


def classify_requirement(text: str) -> str:
    """Classify requirements using keyword matching."""

    text_lower = text.lower()

    # Submission conditions have the highest priority
    submission_keywords = [
        "submitted",
        "submission",
        "submissions",
        "closing date",
        "deadline",
        "will not be accepted",
    ]

    if any(keyword in text_lower for keyword in submission_keywords):
        return "submission"

    # Document-related requirements
    document_keywords = [
        "certificate",
        "technical proposal",
        "financial proposal",
        "company registration",
        "evidence of previous projects",
        "supporting documents",
    ]

    if any(keyword in text_lower for keyword in document_keywords):
        return "documents"

    # Classify other requirements using keyword scores
    scores = {}

    for category, keywords in REQUIREMENT_KEYWORDS.items():
        scores[category] = sum(
            1 for keyword in keywords
            if keyword in text_lower
        )

    if not scores or max(scores.values()) == 0:
        return "other"

    return max(scores, key=scores.get)


def classify_requirement_importance(
    text: str,
    section: str = ""
) -> str:
    """
    Classify a requirement as mandatory, optional, or unclear.
    Uses both the requirement wording and section heading.
    """

    text_lower = text.lower()
    section_lower = section.lower()

    # Check explicit optional wording first
    optional_keywords = [
        "optional",
        "if applicable",
        "where applicable",
        "recommended",
        "preferred",
        "encouraged",
    ]

    has_optional = (
        re.search(r"\bmay\b", text_lower) is not None
        or any(keyword in text_lower for keyword in optional_keywords)
    )

    # Check explicit mandatory wording
    mandatory_keywords = [
        "must",
        "shall",
        "required",
        "mandatory",
        "compulsory",
        "is necessary",
        "will not be accepted",
        "not be accepted",
    ]

    has_mandatory = any(
        re.search(r"\b" + re.escape(keyword) + r"\b", text_lower)
        for keyword in mandatory_keywords
    )

    # Explicit wording takes priority over section headings
    if has_optional and not has_mandatory:
        return "optional"

    if has_mandatory:
        return "mandatory"

    # Use section heading when wording is not explicit
    if "optional documents" in section_lower:
        return "optional"

    if (
        "documents required" in section_lower
        or "mandatory documents" in section_lower
    ):
        return "mandatory"

    return "unclear"


def is_metadata_or_heading(text: str) -> bool:
    """Identify tender metadata and section headings."""

    text_lower = text.lower().strip()

    excluded_labels = [
        "tender title:",
        "tender reference:",
        "reference number:",
        "organization:",
        "budget:",
        "closing date:",
    ]

    if any(text_lower.startswith(label) for label in excluded_labels):
        return True

    headings = [
        "request for tender",
        "eligibility requirements",
        "technical requirements",
        "financial requirements",
        "documents required",
        "optional documents",
        "mandatory documents",
        "additional conditions",
        "requirements",
    ]

    if text_lower in headings:
        return True

    return False


def extract_requirements(text: str) -> list:
    """
    Extract requirement sentences and classify their
    category and importance using section context.
    """

    requirements = []
    current_section = ""

    # Process the document line by line
    for line in text.splitlines():

        line = line.strip()

        if not line:
            continue

        # Detect numbered section headings
        heading_match = re.match(
            r"^\d+(\.\d+)*\s+(.+)$",
            line
        )

        if heading_match:
            current_section = heading_match.group(2).strip()
            continue

        # Skip metadata and headings
        if is_metadata_or_heading(line):
            continue

        # Split sentences within the line
        sentences = re.split(r"(?<=[.!?])\s+", line)

        for part in sentences:

            part = part.strip()

            if not part:
                continue

            # Ignore very short text
            if len(part) < 15:
                continue

            # Ignore general introduction sentences
            if part.lower().startswith(
                ("abc organization invites", "the organization invites")
            ):
                continue

            category = classify_requirement(part)

            # Ignore unrelated text
            if category == "other":
                continue

            importance = classify_requirement_importance(
                part,
                current_section
            )

            # Temporary debugging
            print(
                f"Requirement: {part} | "
                f"Section: {current_section} | "
                f"Importance: {importance}"
            )

            requirements.append({
                "type": category,
                "description": part,
                "importance": importance,
            })

    return requirements
