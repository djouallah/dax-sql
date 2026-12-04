SELECT ReturnQty, sum(ReturnQty) FROM Returns WHERE coalesce(ReturnQty, 0) <> 1 AND (Date IS NULL OR Date <> DATE '2023-02-15') GROUP BY ReturnQty
