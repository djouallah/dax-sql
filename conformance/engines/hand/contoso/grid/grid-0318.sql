SELECT ReturnQty, sum(ReturnQty) FROM Returns GROUP BY ReturnQty HAVING sum(ReturnQty) IS NOT NULL
