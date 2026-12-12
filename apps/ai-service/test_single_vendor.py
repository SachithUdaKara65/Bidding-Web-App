from app.data_loader import get_vendor_by_id

vendor_id = "7059a756-5a59-46ba-859b-98e501fe8c54"

vendor = get_vendor_by_id(vendor_id)

if vendor:
    print("Vendor found!")
    print("ID:", vendor["id"])
    print("Name:", vendor["name"])
    print("Description:", vendor["description"])
else:
    print("Vendor not found!")