
import re


def clean_document_text(text: str) -> str:
    """
    Clean extracted tender text.
    Merge wrapped lines while preserving headings,
    metadata, and bullet points.
    """

    if not text or not text.strip():
        return ""

    text = text.replace("\r\n", "\n").replace("\r", "\n")

    lines = text.split("\n")
    cleaned_lines = []

    previous_type = None
    bullet_pending = False

    for line in lines:
        line = re.sub(r"[ \t]+", " ", line).strip()

        if not line:
            continue

        # Remove PDF page markers
        if re.match(
            r"---\s*Page\s+\d+\s*---",
            line,
            re.IGNORECASE,
        ):
            continue

        # Detect section headings
        is_heading = re.match(
            r"^\d+(\.\d+)*\.?\s+[A-Z].*|"
            r"^(Introduction|Requirements|Documents Required|"
            r"Submission|Eligibility Requirements|"
            r"Technical Requirements|Financial Requirements)$",
            line,
            re.IGNORECASE,
        )

        # Detect tender metadata
        is_metadata = re.match(
            r"^(Tender Title|Tender Reference|Reference Number|"
            r"Organization|Budget|Closing Date)\s*:",
            line,
            re.IGNORECASE,
        )

        # Handle standalone bullet symbols
        if line in ["•", "▪", "●"]:
            bullet_pending = True
            continue

        # Handle bullet symbols attached to text
        is_bullet = line.startswith(("•", "▪", "●", "-"))

        if bullet_pending:
            line = "• " + line
            bullet_pending = False
            is_bullet = True

        # Keep headings separate
        if is_heading:
            cleaned_lines.append(line)
            previous_type = "heading"
            continue

        # Keep metadata separate
        if is_metadata:
            cleaned_lines.append(line)
            previous_type = "metadata"
            continue

        # Keep each new bullet as a separate item
        if is_bullet:
            cleaned_lines.append(line)
            previous_type = "bullet"
            continue

        # Merge wrapped lines only with previous content
        if previous_type in ["content", "bullet"]:
            cleaned_lines[-1] += " " + line
        else:
            cleaned_lines.append(line)

        previous_type = "content"

    return "\n".join(cleaned_lines)


def split_text_into_chunks(
    text: str,
    chunk_size: int = 2000,
    overlap: int = 200,
) -> list[str]:
    """
    Split text into smaller chunks with some overlapping text.
    """

    if not text or not text.strip():
        return []

    if chunk_size <= 0:
        raise ValueError("chunk_size must be greater than 0")

    if overlap < 0 or overlap >= chunk_size:
        raise ValueError(
            "overlap must be >= 0 and smaller than chunk_size"
        )

    chunks = []
    start = 0

    while start < len(text):
        end = start + chunk_size

        chunk = text[start:end].strip()

        if chunk:
            chunks.append(chunk)

        start += chunk_size - overlap

    return chunks

