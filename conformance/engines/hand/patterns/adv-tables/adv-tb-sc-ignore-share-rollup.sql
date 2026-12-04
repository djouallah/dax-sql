-- Customers buying per gender and in all, with the share of all sales.
WITH sa AS (
  SELECT cu.Gender, s.CustomerKey, s.Quantity * s."Net Price" AS amt
  FROM Sales s JOIN Customer cu ON cu.CustomerKey = s.CustomerKey),
tot AS (SELECT sum(amt) AS t FROM sa)
SELECT Gender AS g, grouping(Gender) = 1 AS t, count(DISTINCT CustomerKey), sum(amt) / NULLIF(any_value(tot.t), 0)
FROM sa, tot GROUP BY ROLLUP (Gender)
ORDER BY t, g COLLATE en_us NULLS FIRST
