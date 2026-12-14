
from app.tender_analyzer.summarizer import summarize_tender


sample_text = """
ABC Organization invites qualified vendors to submit proposals
for IT Infrastructure Development.

The estimated project budget is LKR 5,000,000.

The closing date for tender submissions is 30 December 2026.

Vendors must have at least three years of experience.

Vendors must provide network installation services.

Vendors must submit audited financial statements.

The selected vendor should provide maintenance support.

The organization expects the project to be completed within six months.
"""


summary = summarize_tender(sample_text, max_sentences=5)

print("========== TENDER SUMMARY ==========")
print(summary)

assert summary != ""

summary_sentences = [
    sentence
    for sentence in summary.split(".")
    if sentence.strip()
]

assert len(summary_sentences) <= 5

print("\nTender summarization test passed!")
