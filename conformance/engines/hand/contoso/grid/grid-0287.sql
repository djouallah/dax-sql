SELECT ReturnQty, v FROM (
  SELECT ReturnQty, sum(ReturnQty) AS v, 0 AS lvl FROM Returns GROUP BY ReturnQty
  UNION ALL
  SELECT NULL, sum(ReturnQty), 1 FROM Returns
) ORDER BY ReturnQty IS NULL, ReturnQty
