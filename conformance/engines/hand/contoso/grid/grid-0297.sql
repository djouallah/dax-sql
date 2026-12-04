SELECT ProductKey, sum(ReturnQty) AS v FROM Returns WHERE "Date" IS NOT NULL AND coalesce(ReturnQty, 0) = 2 GROUP BY ProductKey
