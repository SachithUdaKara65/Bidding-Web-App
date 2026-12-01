
from app.recommender import generate_recommendations


def main():

    print("Generating hybrid AI recommendations...")
    print("Please wait...\n")

    recommendations = generate_recommendations(top_k=23)

    if not recommendations:
        print("No recommendations available.")
        return

    for vendor in recommendations:

        print("\n" + "=" * 70)
        print("VENDOR:", vendor["vendor_name"])
        print("=" * 70)

        for index, tender in enumerate(
            vendor["recommended_tenders"], start=1
        ):

            print(f"\n{index}. {tender['tender_title']}")
            print("Category:", tender["category"])

            print(
                "Semantic similarity:",
                f"{tender['semantic_score']}%"
            )

            print(
                "Category compatibility:",
                f"{tender['category_score']}%"
            )

            print(
                "Keyword relevance:",
                f"{tender['keyword_score']}%"
            )

            print(
                "FINAL MATCH SCORE:",
                f"{tender['final_score']}%"
            )


if __name__ == "__main__":
    main()
