SELECT ReturnQty, sum(ReturnQty) FROM Returns WHERE Date >= DATE '2024-02-20' OR coalesce(ReturnQty, 0) <> 1 GROUP BY ReturnQty
