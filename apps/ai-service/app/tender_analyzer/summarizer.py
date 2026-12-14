
import re


def summarize_tender(text: str, max_sentences: int = 5) -> str:
    """
    Generate a simple extractive summary of a tender document.
    Select important sentences based on keyword frequency.
    """

    if not text or not text.strip():
        return ""

    if max_sentences <= 0:
        return ""

    text = re.sub(r"\s+", " ", text).strip()

    text = re.sub(r"---\s*Page\s+\d+\s*---", " ", text)

    text = re.sub(
        r"\b\d+(\.\d+)*\.?\s+(Introduction|Requirements|Documents Required|Submission)\b",
        " ",
        text,
        flags=re.IGNORECASE,
    )

    sentences = re.split(r"(?<=[.!?])\s+", text)

    keywords = [
        "experience",
        "registered",
        "registration",
        "qualified",
        "certified",
        "network",
        "equipment",
        "installation",
        "software",
        "hardware",
        "warranty",
        "technical support",
        "financial",
        "bid security",
        "must",
        "shall",
        "required",
        "submitted",
        "deadline",
        "not be accepted",
    ]

    scored_sentences = []

    for index, sentence in enumerate(sentences):
        sentence = sentence.strip()

        if len(sentence) < 20:
            continue

        if re.match(
            r"^(Tender Title|Tender Reference|Reference Number|Organization|Budget|Closing Date)\s*:",
            sentence,
            re.IGNORECASE,
        ):
            continue

        score = sum(
            1 for keyword in keywords
            if keyword in sentence.lower()
        )

        if re.search(r"\b(must|shall)\b", sentence, re.IGNORECASE):
            score += 2

        if re.search(
            r"\b(submitted|deadline|not be accepted)\b",
            sentence,
            re.IGNORECASE,
        ):
            score += 3

        if score > 0:
            scored_sentences.append((score, index, sentence))

    scored_sentences.sort(
        key=lambda item: item[0],
        reverse=True,
    )

    selected = scored_sentences[:max_sentences]

    selected.sort(key=lambda item: item[1])

    return " ".join(
        sentence for _, _, sentence in selected
    )


def extract_tender_overview(text: str) -> str:
    """
    Extract the introductory description of a tender.
    """

    if not text:
        return ""

    match = re.search(
        r"Introduction\s*:?\s*(.*?)(?=\n\s*(?:\d+\.)?\s*Requirements\b)",
        text,
        flags=re.IGNORECASE | re.DOTALL,
    )

    if not match:
        return ""

    overview = match.group(1)

    overview = re.sub(r"[•▪●]", "", overview)
    overview = re.sub(r"\s+", " ", overview)

    return overview.strip()




def generate_paragraph_summary(
    fields: dict,
    requirements: list,
    overview: str = "",
) -> str:
    """
    Generate a readable paragraph from extracted
    tender information and requirements.
    """

    sentences = []

    # 1. Tender overview
    if overview:
        sentences.append(overview.strip())

    # 2. Budget and closing date
    budget = fields.get("budget")
    closing_date = fields.get("closing_date")

    if budget and closing_date:
        sentences.append(
            f"The project has an estimated budget of {budget} "
            f"and a submission deadline of {closing_date}."
        )
    elif budget:
        sentences.append(
            f"The project has an estimated budget of {budget}."
        )
    elif closing_date:
        sentences.append(
            f"The submission deadline is {closing_date}."
        )

    # 3. Group requirements
    grouped = {
        "eligibility": [],
        "technical": [],
        "financial": [],
        "documents": [],
        "submission": [],
    }

    for requirement in requirements:
        category = requirement.get("type", "other")
        description = requirement.get("description", "").strip()

        # Remove bullet symbols
        description = description.lstrip("•▪● ").strip()

        if category in grouped and description:
            grouped[category].append(description)

    # 4. Add eligibility and technical requirements
    for category in ["eligibility", "technical", "financial"]:
        for description in grouped[category]:
            sentences.append(description.rstrip(".!? ") + ".")

    # 5. Format document names
    if grouped["documents"]:

        document_articles = {
            "company registration certificate": "a company registration certificate",
            "technical proposal": "a technical proposal",
            "financial proposal": "a financial proposal",
            "evidence": "evidence",
        }

        documents = []

        for document in grouped["documents"]:
            document = document.strip().rstrip(".!? ")
            lower_document = document.lower()

            formatted = document_articles.get(
                lower_document,
                lower_document,
            )

            if lower_document.startswith("evidence"):
                formatted = lower_document

            documents.append(formatted)

        if len(documents) == 1:
            document_text = documents[0]

        elif len(documents) == 2:
            document_text = f"{documents[0]} and {documents[1]}"

        else:
            document_text = (
                ", ".join(documents[:-1])
                + ", and "
                + documents[-1]
            )

        sentences.append(
            f"Vendors are required to submit {document_text}."
        )

    # 6. Submission conditions
    for description in grouped["submission"]:
        sentences.append(description.rstrip(".!? ") + ".")

    # 7. Remove duplicate sentences
    final_sentences = []
    seen = set()

    for sentence in sentences:
        sentence = sentence.strip()

        if not sentence:
            continue

        if sentence.lower() not in seen:
            final_sentences.append(sentence)
            seen.add(sentence.lower())

    return " ".join(final_sentences)



def generate_structured_summary(
    fields: dict,
    requirements: list,
    overview: str = "",
) -> str:
    """
    Generate a clear, readable paragraph summarizing
    the important information in a tender document.
    """

    return generate_paragraph_summary(
        fields,
        requirements,
        overview,
    )
