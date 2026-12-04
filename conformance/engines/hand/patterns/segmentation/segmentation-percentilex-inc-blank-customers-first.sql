-- Per country: customers, 2022 buyers, percentiles of every customer's 2022 sales (a blank counts
-- and sorts first, as 0; a percentile on blanks only is blank), the median of the buyers alone, and
-- MEDIANX over every customer (the same rule as the 0.5 percentile).
WITH cs AS (
  SELECT x.CustomerKey, sum(x.Quantity * x."Net Price") AS s FROM Sales x JOIN "Date" d ON d."Date" = x."Order Date"
  WHERE d.Year = 2022 GROUP BY ALL),
c AS (SELECT c.Country, c.CustomerKey, cs.s FROM Customer c LEFT JOIN cs ON cs.CustomerKey = c.CustomerKey),
v AS (SELECT Country, count(*) AS cnt, count(s) AS buyers, list(s ORDER BY coalesce(s, 0), s NULLS FIRST) AS l,
        quantile_cont(s, 0.5) AS pb FROM c GROUP BY Country),
p AS (SELECT *,
  list_transform([0.1 * (cnt - 1) + 1, 0.5 * (cnt - 1) + 1, 0.9 * (cnt - 1) + 1],
    lambda r: CASE WHEN r = floor(r) OR floor(r) >= cnt THEN l[floor(r)::INT]
         WHEN l[floor(r)::INT] IS NULL AND l[floor(r)::INT + 1] IS NULL THEN NULL
         ELSE coalesce(l[floor(r)::INT], 0) + (r - floor(r)) * (coalesce(l[floor(r)::INT + 1], 0) - coalesce(l[floor(r)::INT], 0)) END) AS pv
  FROM v)
SELECT Country, cnt, nullif(buyers, 0), pv[1], pv[2], pv[3], pb, pv[2] FROM p ORDER BY Country COLLATE en_us
