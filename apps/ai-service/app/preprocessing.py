
def clean_text(value):
    """
    Convert a value to clean text.
    If the value is empty or None, return an empty string.
    """
    if value is None:
        return ""

    return " ".join(str(value).split())


def prepare_tender_text(tender):
    """
    Prepare tender information for the AI model.
    """
    title = clean_text(tender.get("title"))
    category = clean_text(tender.get("category"))
    description = clean_text(tender.get("description"))

    text = f"""
    Tender: {title}.
    Category: {category}.
    Requirements: {description}.
    """

    return clean_text(text)


def prepare_vendor_text(vendor):
    """
    Prepare vendor information for the AI model.
    """
    name = clean_text(vendor.get("name"))
    description = clean_text(vendor.get("description"))

    text = f"""
    Vendor: {name}.
    Services and capabilities: {description}.
    """

    return clean_text(text)
