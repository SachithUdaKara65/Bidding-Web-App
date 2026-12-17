from psycopg.rows import dict_row

from app.database import get_connection


def get_active_items(exclude_seller_id=None, exclude_item_id=None):
    conditions = [
        '"status" = \'ACTIVE\'',
        '"endsAt" > CURRENT_TIMESTAMP',
    ]
    params = []

    if exclude_seller_id:
        conditions.append('"sellerId" != %s')
        params.append(exclude_seller_id)

    if exclude_item_id:
        conditions.append('"id" != %s')
        params.append(exclude_item_id)

    where_clause = " AND ".join(conditions)

    query = f"""
        SELECT
            i."id",
            i."sellerId",
            i."title",
            i."description",
            i."category"::text AS "category",
            i."condition"::text AS "condition",
            i."startingPrice"::float AS "startingPrice",
            i."minBidIncrement"::float AS "minBidIncrement",
            i."currentHighestBid"::float AS "currentHighestBid",
            i."buyNowPrice"::float AS "buyNowPrice",
            i."status"::text AS "status",
            i."endsAt",
            (
                SELECT COUNT(*)::int
                FROM "Bid" b
                WHERE b."itemId" = i."id"
            ) AS "bidCount",
            (
                SELECT img."imageUrl"
                FROM "ItemImage" img
                WHERE img."itemId" = i."id"
                ORDER BY img."sortOrder" ASC
                LIMIT 1
            ) AS "coverImage"
        FROM "Item" i
        WHERE {where_clause}
        ORDER BY i."endsAt" ASC
    """

    with get_connection() as connection:
        with connection.cursor(row_factory=dict_row) as cursor:
            cursor.execute(query, tuple(params))
            return cursor.fetchall()


def get_item_by_id(item_id):
    query = """
        SELECT
            i."id",
            i."sellerId",
            i."title",
            i."description",
            i."category"::text AS "category",
            i."condition"::text AS "condition",
            i."startingPrice"::float AS "startingPrice",
            i."currentHighestBid"::float AS "currentHighestBid",
            i."buyNowPrice"::float AS "buyNowPrice",
            i."status"::text AS "status",
            i."endsAt"
        FROM "Item" i
        WHERE i."id" = %s
    """

    with get_connection() as connection:
        with connection.cursor(row_factory=dict_row) as cursor:
            cursor.execute(query, (item_id,))
            return cursor.fetchone()


def get_user_interest_items(user_id):
    query = """
        SELECT DISTINCT ON (i."id")
            i."id",
            i."title",
            i."description",
            i."category"::text AS "category",
            i."condition"::text AS "condition"
        FROM "Item" i
        LEFT JOIN "Bid" b ON b."itemId" = i."id" AND b."bidderId" = %s
        LEFT JOIN "AuctionOrder" o ON o."itemId" = i."id" AND o."buyerId" = %s
        WHERE b."id" IS NOT NULL OR o."id" IS NOT NULL
        ORDER BY i."id", i."createdAt" DESC
        LIMIT 30
    """

    with get_connection() as connection:
        with connection.cursor(row_factory=dict_row) as cursor:
            cursor.execute(query, (user_id, user_id))
            return cursor.fetchall()


def get_comparable_items(limit=200):
    query = """
        SELECT
            i."id",
            i."title",
            i."description",
            i."category"::text AS "category",
            i."condition"::text AS "condition",
            i."startingPrice"::float AS "startingPrice",
            i."currentHighestBid"::float AS "currentHighestBid",
            i."status"::text AS "status"
        FROM "Item" i
        WHERE i."status" IN ('ACTIVE', 'SOLD', 'ENDED')
        ORDER BY i."createdAt" DESC
        LIMIT %s
    """

    with get_connection() as connection:
        with connection.cursor(row_factory=dict_row) as cursor:
            cursor.execute(query, (limit,))
            return cursor.fetchall()
