-- Not The Owner keeps every store (a blank owner differs from the user too); COUNTROWS(Store)
-- counts the stored rows, not the blank row
SELECT * FROM (
  SELECT st."Owner UPN" AS owner, COUNT(*) AS stores, SUM(s.amt) AS sales
  FROM Store st LEFT JOIN (SELECT StoreKey, SUM(Amount) AS amt FROM Sales GROUP BY ALL) s USING (StoreKey)
  GROUP BY 1
) ORDER BY owner IS NOT NULL, lower(owner)
