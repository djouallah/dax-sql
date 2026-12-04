SELECT (SELECT sum(ReturnQty) FROM Returns WHERE coalesce(ProductKey, 0) >= 4) AS v
