SELECT ReturnQty, sum(ReturnQty) AS v FROM Returns GROUP BY ReturnQty HAVING coalesce(sum(ReturnQty), 0) > 0
