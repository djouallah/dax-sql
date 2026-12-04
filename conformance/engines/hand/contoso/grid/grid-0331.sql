SELECT ProductKey, sum(ReturnQty) FROM Returns WHERE ReturnQty IS NOT NULL OR coalesce(ReturnQty, 0) <> 1 GROUP BY ProductKey
