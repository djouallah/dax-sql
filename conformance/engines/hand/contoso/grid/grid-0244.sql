SELECT ReturnQty, sum(ReturnQty) * 2, coalesce(sum(ReturnQty), 0) + 1, coalesce(sum(ReturnQty), 0) FROM Returns GROUP BY ReturnQty
