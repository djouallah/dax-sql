SELECT ReturnQty, sum(ReturnQty) FROM Returns WHERE "Date" IS NOT NULL GROUP BY ReturnQty
