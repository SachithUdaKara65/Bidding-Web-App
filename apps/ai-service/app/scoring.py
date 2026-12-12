
import re


# Initial category-to-capability mapping.
# These keywords should be refined using your actual tender categories.
CATEGORY_CAPABILITIES = {
        "cloud services": {
        "core": [
            "cloud migration",
            "managed kubernetes",
            "cloud infrastructure",
            "cloud deployment",
            "cloud hosting"
        ],
        "supporting": [
            "container orchestration",
            "cloud security",
            "devops",
            "infrastructure management"
        ]
    },

    "it hardware": {
        "core": [
            "servers",
            "computer systems",
            "desktop computers",
            "laptops",
            "data center hardware"
        ],
        "supporting": [
            "network storage",
            "storage devices",
            "computer accessories",
            "hardware installation",
            "hardware maintenance"
        ]
    },

    "industrial equipment": {
        "core": [
            "heavy machinery",
            "industrial generators",
            "manufacturing equipment",
            "mechanical equipment",
            "industrial tools"
        ],
        "supporting": [
            "mechanical components",
            "spare parts",
            "equipment maintenance"
        ]
    },

    "networking": {
        "core": [
            "network equipment",
            "routers",
            "switches",
            "firewalls"
        ],
        "supporting": [
            "wireless networking",
            "network infrastructure",
            "network deployment"
        ]
    },

    "enterprise software": {
        "core": [
            "enterprise software",
            "erp implementation",
            "software development",
            "web application development"
        ],
        "supporting": [
            "database systems",
            "system integration"
        ]
    },

      "construction": {
        "core": [
            "civil engineering",
            "building construction",
            "electrical installations",
            "road construction"
        ],
        "supporting": [
            "infrastructure development",
            "structural works",
            "building contractor"
        ]
    },

    "cybersecurity": {
        "core": [
            "cybersecurity",
            "penetration testing",
            "vulnerability assessment"
        ],
        "supporting": [
            "security monitoring",
            "security auditing",
            "encryption"
        ]
    },

    "consultancy": {
        "core": [
            "IT consulting",
            "technology consulting",
            "business consulting"
        ],
        "supporting": [
            "technical advisory",
            "digital transformation consulting"
        ]
    }
}

STOP_WORDS = {
    "the", "and", "for", "with", "from", "that",
    "this", "are", "was", "were", "has", "have",
    "had", "will", "can", "our", "their", "your",
    "into", "about", "which", "who", "what",
    "services", "service", "supply", "supplies",
    "project", "tender", "vendor", "provides",
    "specializing", "specialised", "including",
    "using", "such", "based", "public", "rfp"
}


def tokenize(text):
    """
    Convert text into a set of meaningful words.
    """
    words = re.findall(r"[a-z0-9]+", text.lower())

    return {
        word for word in words
        if len(word) > 2 and word not in STOP_WORDS
    }


def calculate_category_score(vendor, tender):

    category = tender.get("category", "").strip().lower()

    capabilities = CATEGORY_CAPABILITIES.get(category)

    if not capabilities:
        return 50.0

    vendor_text = (
        f"{vendor.get('name', '')} "
        f"{vendor.get('description', '')}"
    ).lower()

    core_matches = [
        phrase for phrase in capabilities["core"]
        if phrase.lower() in vendor_text
    ]

    supporting_matches = [
        phrase for phrase in capabilities["supporting"]
        if phrase.lower() in vendor_text
    ]

    core_score = (
        len(core_matches) / len(capabilities["core"])
    ) * 100

    supporting_score = (
        len(supporting_matches) / len(capabilities["supporting"])
    ) * 100

    final_category_score = (
        core_score * 0.80 +
        supporting_score * 0.20
    )

    return round(final_category_score, 2)


def calculate_keyword_score(vendor, tender):
    """
    Measure keyword overlap between tender requirements
    and vendor capabilities.
    """

    tender_text = (
        f"{tender.get('title', '')} "
        f"{tender.get('description', '')}"
    )

    vendor_text = (
        f"{vendor.get('name', '')} "
        f"{vendor.get('description', '')}"
    )

    tender_keywords = tokenize(tender_text)
    vendor_keywords = tokenize(vendor_text)

    if not tender_keywords:
        return 0.0

    matched_keywords = tender_keywords.intersection(
        vendor_keywords
    )

    score = (
        len(matched_keywords) / len(tender_keywords)
    ) * 100

    return round(score, 2)


def calculate_final_score(semantic_score, category_score, keyword_score):
    """
    Combine all scoring components into one final score.
    """

    final_score = (
        (semantic_score * 0.60) +
        (category_score * 0.25) +
        (keyword_score * 0.15)
    )

    return round(final_score, 2)
