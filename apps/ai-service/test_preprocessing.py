
from app.data_loader import (
    get_open_tenders,
    get_vendor_profiles,
)

from app.preprocessing import (
    prepare_tender_text,
    prepare_vendor_text,
)


def main():
    tenders = get_open_tenders()
    vendors = get_vendor_profiles()

    print("Tenders loaded:", len(tenders))
    print("Vendors loaded:", len(vendors))

    if tenders:
        tender_text = prepare_tender_text(tenders[0])

        print("\nPrepared tender text:")
        print(tender_text)

    if vendors:
        vendor_text = prepare_vendor_text(vendors[0])

        print("\nPrepared vendor text:")
        print(vendor_text)


if __name__ == "__main__":
    main()
