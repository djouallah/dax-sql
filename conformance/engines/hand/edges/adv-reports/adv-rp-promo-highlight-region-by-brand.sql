-- sales per Product Brand, beside the sales of stores in Europe (left join on the brand, blank to blank)
WITH f AS (
  SELECT p.Brand, r.Region, s.Quantity * s."Unit Price" AS amt
  FROM Sales AS s LEFT JOIN Product AS p ON p.ProductKey = s.ProductKey
  LEFT JOIN Store AS st ON st.StoreKey = s.StoreKey
  LEFT JOIN Country AS c ON c.CountryKey = st.CountryKey
  LEFT JOIN Region AS r ON r.RegionKey = c.RegionKey
),
a AS (SELECT Brand, SUM(amt) AS amt FROM f GROUP BY Brand HAVING SUM(amt) IS NOT NULL),
h AS (SELECT Brand, SUM(amt) AS amt FROM f WHERE lower(Region) = 'europe' GROUP BY Brand HAVING SUM(amt) IS NOT NULL)
SELECT a.Brand, a.amt, h.amt
FROM a LEFT JOIN h ON h.Brand IS NOT DISTINCT FROM a.Brand
ORDER BY a.Brand COLLATE en_us NULLS FIRST
