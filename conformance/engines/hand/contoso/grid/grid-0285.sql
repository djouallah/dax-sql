SELECT ReturnQty, sum(ReturnQty) AS v FROM Returns GROUP BY ReturnQty ORDER BY v DESC NULLS LAST, ReturnQty NULLS FIRST
