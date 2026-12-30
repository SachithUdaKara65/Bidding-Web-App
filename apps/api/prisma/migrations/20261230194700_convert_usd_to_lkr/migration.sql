-- Existing monetary values were stored in USD; convert them at 330 LKR per USD.
ALTER TABLE "Item"
  ALTER COLUMN "startingPrice" TYPE DECIMAL(15, 2),
  ALTER COLUMN "minBidIncrement" TYPE DECIMAL(15, 2),
  ALTER COLUMN "currentHighestBid" TYPE DECIMAL(15, 2),
  ALTER COLUMN "buyNowPrice" TYPE DECIMAL(15, 2);

ALTER TABLE "Bid"
  ALTER COLUMN "amount" TYPE DECIMAL(15, 2);

ALTER TABLE "AuctionOrder"
  ALTER COLUMN "finalPrice" TYPE DECIMAL(15, 2);

UPDATE "Item"
SET
  "startingPrice" = "startingPrice" * 330,
  "minBidIncrement" = "minBidIncrement" * 330,
  "currentHighestBid" = "currentHighestBid" * 330,
  "buyNowPrice" = "buyNowPrice" * 330;

UPDATE "Bid"
SET "amount" = "amount" * 330;

UPDATE "AuctionOrder"
SET "finalPrice" = "finalPrice" * 330;

ALTER TABLE "Item"
ALTER COLUMN "minBidIncrement" SET DEFAULT 330;
