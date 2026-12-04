SELECT ReturnQty, sum(ReturnQty) FROM Returns WHERE coalesce(ReturnQty, 0) <> 1 GROUP BY ReturnQty
