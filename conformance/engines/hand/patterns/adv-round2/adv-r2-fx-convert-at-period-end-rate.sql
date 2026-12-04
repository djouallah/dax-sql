-- A currency's rate on a date: its rate on the last date on or before it that has one. By year and
-- quarter: the sum over (date, currency) of the day's sales times that day's rate; the sum over
-- currencies of the quarter's sales times the rate on the quarter's last date.
WITH q AS (SELECT Year, Quarter, min("Date") AS lo, max("Date") AS hi FROM "Date" GROUP BY ALL),
dc AS (SELECT "Order Date" AS dt, CurrencyCode, sum(Quantity * "Net Price") AS amt FROM Sales GROUP BY ALL),
dcr AS (SELECT dc.*, (SELECT avg(Rate) FROM ExchangeRate e WHERE e.CurrencyCode = dc.CurrencyCode
                       AND e."Date" = (SELECT max("Date") FROM ExchangeRate x WHERE x.CurrencyCode = dc.CurrencyCode AND x."Date" <= dc.dt)) AS rate
        FROM dc),
qc AS (SELECT q.Year, q.Quarter, q.hi, dc.CurrencyCode, sum(dc.amt) AS amt FROM q JOIN dc ON dc.dt BETWEEN q.lo AND q.hi GROUP BY ALL),
r AS (SELECT q.Year, q.Quarter,
  (SELECT sum(amt * rate) FROM dcr WHERE dt BETWEEN q.lo AND q.hi) AS daily,
  (SELECT sum(qc.amt * (SELECT avg(Rate) FROM ExchangeRate e WHERE e.CurrencyCode = qc.CurrencyCode
                         AND e."Date" = (SELECT max("Date") FROM ExchangeRate x WHERE x.CurrencyCode = qc.CurrencyCode AND x."Date" <= qc.hi)))
     FROM qc WHERE qc.Year = q.Year AND qc.Quarter = q.Quarter) AS closing
  FROM q)
SELECT * FROM r WHERE daily IS NOT NULL OR closing IS NOT NULL ORDER BY Year, Quarter
