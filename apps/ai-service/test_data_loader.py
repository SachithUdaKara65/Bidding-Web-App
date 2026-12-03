
from app.data_loader import (
    get_open_tenders,
    get_vendor_profiles,
)


def main():
    try:
        tenders = get_open_tenders()
        vendors = get_vendor_profiles()

        print("Data loaded successfully!")
        print("Open tenders:", len(tenders))
        print("Vendor organizations:", len(vendors))

        if tenders:
            print("\nSample tender:")
            print("Title:", tenders[0]["title"])
            print("Category:", tenders[0]["category"])
            print("Budget:", tenders[0]["estimatedBudget"])
            print("Deadline:", tenders[0]["submissionDeadline"])

        if vendors:
            print("\nSample vendor:")
            print("Name:", vendors[0]["name"])
            print("Description:", vendors[0]["description"])

    except Exception as error:
        print("Data loading failed!")
        print(error)


if __name__ == "__main__":
    main()
