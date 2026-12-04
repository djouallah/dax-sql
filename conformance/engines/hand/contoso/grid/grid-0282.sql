SELECT ProductKey, sum(ReturnQty) AS v FROM Returns GROUP BY ProductKey HAVING coalesce(sum(ReturnQty), 0) > 0
