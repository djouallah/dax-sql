-- Matrix Currency x Year: sales, sales in USD through each day's last known rate, the average daily rate.
WITH cur AS (SELECT Currency AS cn, CurrencyCode AS cc, false AS t0 FROM Currency UNION ALL SELECT NULL, NULL, true),
yrs AS (SELECT DISTINCT Year AS y, false AS t1 FROM "Date" UNION ALL SELECT NULL, true),
-- the rate of a currency on a date: its average rate on the last date up to it with a rate for that currency
rc AS (SELECT dd."Date" AS d, dd.Year AS y, c.CurrencyCode AS cc,
         (SELECT avg(e.Rate) FROM ExchangeRate e WHERE e.CurrencyCode = c.CurrencyCode AND e."Date" =
            (SELECT max(e2."Date") FROM ExchangeRate e2 WHERE e2.CurrencyCode = c.CurrencyCode AND e2."Date" <= dd."Date")) AS rate
       FROM "Date" dd CROSS JOIN Currency c),
-- the same over all currencies: the last date with any rate, averaged over every currency's rates that day
ra AS (SELECT dd."Date" AS d, dd.Year AS y,
         (SELECT avg(e.Rate) FROM ExchangeRate e WHERE e."Date" =
            (SELECT max(e2."Date") FROM ExchangeRate e2 WHERE e2."Date" <= dd."Date")) AS rate
       FROM "Date" dd),
sd AS (SELECT s."Order Date" AS d, d.Year AS y, s.CurrencyCode AS cc, sum(s.Quantity * s."Net Price") AS amt
       FROM Sales s JOIN "Date" d ON d."Date" = s."Order Date" GROUP BY ALL),
usd AS (SELECT sd.*, sd.amt * rc.rate AS u FROM sd LEFT JOIN rc ON rc.d = sd.d AND rc.cc = sd.cc),
core AS (SELECT cur.cn, cur.t0, yrs.y, yrs.t1,
   (SELECT sum(amt) FROM usd WHERE (cur.t0 OR usd.cc = cur.cc) AND (yrs.t1 OR usd.y = yrs.y)) AS amt,
   (SELECT sum(u) FROM usd WHERE (cur.t0 OR usd.cc = cur.cc) AND (yrs.t1 OR usd.y = yrs.y)) AS u,
   CASE WHEN cur.t0 THEN (SELECT avg(rate) FROM ra WHERE yrs.t1 OR ra.y = yrs.y)
        ELSE (SELECT avg(rate) FROM rc WHERE rc.cc = cur.cc AND (yrs.t1 OR rc.y = yrs.y)) END AS ar
  FROM cur CROSS JOIN yrs),
c2 AS (SELECT * FROM core WHERE amt IS NOT NULL OR u IS NOT NULL OR ar IS NOT NULL),
sec AS (SELECT y, t1, row_number() OVER (ORDER BY t1, y) - 1 AS ix FROM (SELECT DISTINCT y, t1 FROM c2))
SELECT y, t1 FROM sec ORDER BY ix;
WITH cur AS (SELECT Currency AS cn, CurrencyCode AS cc, false AS t0 FROM Currency UNION ALL SELECT NULL, NULL, true),
yrs AS (SELECT DISTINCT Year AS y, false AS t1 FROM "Date" UNION ALL SELECT NULL, true),
-- the rate of a currency on a date: its average rate on the last date up to it with a rate for that currency
rc AS (SELECT dd."Date" AS d, dd.Year AS y, c.CurrencyCode AS cc,
         (SELECT avg(e.Rate) FROM ExchangeRate e WHERE e.CurrencyCode = c.CurrencyCode AND e."Date" =
            (SELECT max(e2."Date") FROM ExchangeRate e2 WHERE e2.CurrencyCode = c.CurrencyCode AND e2."Date" <= dd."Date")) AS rate
       FROM "Date" dd CROSS JOIN Currency c),
-- the same over all currencies: the last date with any rate, averaged over every currency's rates that day
ra AS (SELECT dd."Date" AS d, dd.Year AS y,
         (SELECT avg(e.Rate) FROM ExchangeRate e WHERE e."Date" =
            (SELECT max(e2."Date") FROM ExchangeRate e2 WHERE e2."Date" <= dd."Date")) AS rate
       FROM "Date" dd),
sd AS (SELECT s."Order Date" AS d, d.Year AS y, s.CurrencyCode AS cc, sum(s.Quantity * s."Net Price") AS amt
       FROM Sales s JOIN "Date" d ON d."Date" = s."Order Date" GROUP BY ALL),
usd AS (SELECT sd.*, sd.amt * rc.rate AS u FROM sd LEFT JOIN rc ON rc.d = sd.d AND rc.cc = sd.cc),
core AS (SELECT cur.cn, cur.t0, yrs.y, yrs.t1,
   (SELECT sum(amt) FROM usd WHERE (cur.t0 OR usd.cc = cur.cc) AND (yrs.t1 OR usd.y = yrs.y)) AS amt,
   (SELECT sum(u) FROM usd WHERE (cur.t0 OR usd.cc = cur.cc) AND (yrs.t1 OR usd.y = yrs.y)) AS u,
   CASE WHEN cur.t0 THEN (SELECT avg(rate) FROM ra WHERE yrs.t1 OR ra.y = yrs.y)
        ELSE (SELECT avg(rate) FROM rc WHERE rc.cc = cur.cc AND (yrs.t1 OR rc.y = yrs.y)) END AS ar
  FROM cur CROSS JOIN yrs),
c2 AS (SELECT * FROM core WHERE amt IS NOT NULL OR u IS NOT NULL OR ar IS NOT NULL),
sec AS (SELECT y, t1, row_number() OVER (ORDER BY t1, y) - 1 AS ix FROM (SELECT DISTINCT y, t1 FROM c2))
SELECT c2.cn, c2.t0, c2.amt, c2.u, c2.ar, sec.ix FROM c2 JOIN sec ON sec.y IS NOT DISTINCT FROM c2.y AND sec.t1 = c2.t1
ORDER BY c2.t0 DESC, c2.cn, sec.ix
