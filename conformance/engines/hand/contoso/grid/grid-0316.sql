SELECT sum(ReturnQty) FROM Returns WHERE coalesce(ReturnQty, 0) BETWEEN 1 AND 1
