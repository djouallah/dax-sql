SELECT sum(ReturnQty) FROM Returns WHERE coalesce(ReturnQty, 0) = 1
