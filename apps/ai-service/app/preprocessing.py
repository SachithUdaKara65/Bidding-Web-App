def clean_text(value):
    if value is None:
        return ""
    return " ".join(str(value).split())


def prepare_item_text(item):
    title = clean_text(item.get("title"))
    category = clean_text(item.get("category"))
    condition = clean_text(item.get("condition")).replace("_", " ")
    description = clean_text(item.get("description"))

    text = f"Item: {title}. Category: {category}. Condition: {condition}. Details: {description}."
    return clean_text(text)
