
from app.recommender import generate_recommendations

vendor_id = "d3e8ac38-a9f0-445c-8615-363104ee7046"

recommendations = generate_recommendations(
    vendor_id=vendor_id,
    top_k=5
)

if recommendations:
    print("=" * 60)
    print("VENDOR:", recommendations["vendor_name"])
    print("=" * 60)

    for index, tender in enumerate(
        recommendations["recommended_tenders"], start=1
    ):
        print(f"\n{index}. {tender['tender_title']}")
        print("Category:", tender["category"])

else:
    print("No vendor recommendations found.")
S