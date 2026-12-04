-- PERCENTILEX.EXC over all the country's customers, their 2022 sales, blanks included and ordered
-- first (an interpolation between two blanks is blank, a blank bound counts as 0 otherwise);
-- PERCENTILE.EXC of birth year.
WITH c AS (
  SELECT CustomerKey, Country, "Birth Year" AS by FROM Customer
  WHERE Country IN ('France', 'Germany', 'United States', 'Australia')),
s AS (
  SELECT s.CustomerKey, sum(s.Quantity * s."Net Price") AS amt
  FROM Sales s JOIN "Date" d ON d."Date" = s."Order Date"
  WHERE d."Year" = 2022 GROUP BY s.CustomerKey),
g AS (
  SELECT c.Country, count(s.amt) AS buyers,
         list(s.amt ORDER BY s.amt NULLS FIRST) AS l,
         list(c.by::DOUBLE ORDER BY c.by) FILTER (WHERE c.by IS NOT NULL) AS b
  FROM c LEFT JOIN s ON s.CustomerKey = c.CustomerKey GROUP BY c.Country),
p AS (SELECT Country, l, k, k * (len(l) + 1) AS r, floor(k * (len(l) + 1))::INT AS i
      FROM g, (VALUES (0.2), (0.5), (0.8)) t(k)),
pe AS (
  SELECT Country, k,
    CASE WHEN r < 1 OR r > len(l) THEN NULL
         WHEN i = len(l) OR r = i THEN l[i]
         WHEN l[i] IS NULL AND l[i + 1] IS NULL THEN NULL
         ELSE coalesce(l[i], 0) + (r - i) * (coalesce(l[i + 1], 0) - coalesce(l[i], 0)) END AS v
  FROM p),
pb AS (
  SELECT Country, CASE WHEN r < 1 OR r > len(b) THEN NULL WHEN i = len(b) OR r = i THEN b[i]
                       ELSE b[i] + (r - i) * (b[i + 1] - b[i]) END AS v
  FROM (SELECT Country, b, 0.5 * (len(b) + 1) AS r, floor(0.5 * (len(b) + 1))::INT AS i FROM g))
SELECT g.Country, nullif(g.buyers, 0),
       (SELECT v FROM pe WHERE pe.Country = g.Country AND k = 0.2),
       (SELECT v FROM pe WHERE pe.Country = g.Country AND k = 0.5),
       (SELECT v FROM pe WHERE pe.Country = g.Country AND k = 0.8),
       pb.v
FROM g JOIN pb USING (Country)
ORDER BY g.Country
