
from psycopg.rows import dict_row

from app.database import get_connection


def get_open_tenders():
    query = """
        SELECT
            "id",
            "title",
            "description",
            "category",
            "estimatedBudget",
            "status",
            "submissionDeadline",
            "openingDate",
            "buyerOrgId"
        FROM "Tender"
        WHERE "status" = %s
          AND "submissionDeadline" > CURRENT_TIMESTAMP
        ORDER BY "submissionDeadline" ASC
    """

    with get_connection() as connection:
        with connection.cursor(row_factory=dict_row) as cursor:
            cursor.execute(query, ("OPEN_FOR_BIDDING",))
            tenders = cursor.fetchall()

    return tenders


def get_vendor_profiles():
    query = """
        SELECT
            "id",
            "name",
            COALESCE("description", '') AS "description"
        FROM "Organization"
        WHERE "type" = %s
        ORDER BY "name" ASC
    """

    with get_connection() as connection:
        with connection.cursor(row_factory=dict_row) as cursor:
            cursor.execute(query, ("VENDOR",))
            vendors = cursor.fetchall()

    return vendors

def get_vendor_by_id(vendor_id):
    query = """
        SELECT
            "id",
            "name",
            COALESCE("description", '') AS "description"
        FROM "Organization"
        WHERE "type" = 'VENDOR'
        AND "id" = %s;
    """

    with get_connection() as conn:
        with conn.cursor(row_factory=dict_row) as cur:
            cur.execute(query, (vendor_id,))
            return cur.fetchone()