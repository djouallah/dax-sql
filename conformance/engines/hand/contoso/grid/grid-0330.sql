SELECT ProductKey, sum(ReturnQty) FROM Returns WHERE "Date" IS DISTINCT FROM DATE '2024-03-20' AND coalesce(ProductKey, 0) < 2 GROUP BY ProductKey
