-- Per year and quarter: each customer's quarter sales, the bands' customer counts and their sales;
-- percentiles over the four bands' sales, a band without customers a blank that counts and sorts
-- first (as 0); a percentile that falls on blanks only is blank.
WITH cs AS (
  SELECT d.Year, d.Quarter, x.CustomerKey, sum(x.Quantity * x."Net Price") AS s
  FROM Sales x JOIN "Date" d ON d."Date" = x."Order Date" GROUP BY ALL),
bs AS (
  SELECT q.Year, q.Quarter, g.Segment,
    (SELECT nullif(count(*), 0) FROM cs WHERE cs.Year = q.Year AND cs.Quarter = q.Quarter AND cs.s >= g."Min Sales" AND cs.s < g."Max Sales") AS n,
    (SELECT sum(cs.s) FROM cs WHERE cs.Year = q.Year AND cs.Quarter = q.Quarter AND cs.s >= g."Min Sales" AND cs.s < g."Max Sales") AS amt
  FROM (SELECT DISTINCT Year, Quarter FROM cs) q, Segments g),
v AS (SELECT Year, Quarter, list(amt ORDER BY coalesce(amt, 0), amt NULLS FIRST) AS l, count(*) AS cnt,
        max(n) FILTER (WHERE Segment = 'Top') AS top, max(n) FILTER (WHERE Segment = 'Low') AS low FROM bs GROUP BY ALL),
p AS (SELECT *,
  list_transform([0.2 * (cnt + 1), 0.5 * (cnt + 1), 0.8 * (cnt + 1), 0.2 * (cnt - 1) + 1, 0.8 * (cnt - 1) + 1],
    lambda r: CASE WHEN r < 1 OR r > cnt THEN NULL
         WHEN r = floor(r) OR floor(r) >= cnt THEN l[floor(r)::INT]
         WHEN l[floor(r)::INT] IS NULL AND l[floor(r)::INT + 1] IS NULL THEN NULL
         ELSE coalesce(l[floor(r)::INT], 0) + (r - floor(r)) * (coalesce(l[floor(r)::INT + 1], 0) - coalesce(l[floor(r)::INT], 0)) END) AS pv
  FROM v)
SELECT Year, Quarter, top, low, pv[1], pv[2], pv[3], pv[4], pv[5] FROM p ORDER BY Year, Quarter
