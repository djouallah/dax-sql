SELECT ReturnQty, sum(ReturnQty) AS v FROM Returns GROUP BY ReturnQty ORDER BY ReturnQty NULLS FIRST
