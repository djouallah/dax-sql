-- By category in 2024: the sum over (date, currency) of the day's sales times the currency's rate
-- on the last date on or before it with one; the same in 2023 (PY); (cur - PY) / PY.
WITH dc AS (SELECT c.Category, sa."Order Date" AS dt, sa.CurrencyCode, sum(sa.Quantity * sa."Net Price") AS amt
            FROM Sales sa JOIN Product p USING (ProductKey) JOIN Subcategory sc USING (SubcategoryKey) JOIN Category c USING (CategoryKey)
            GROUP BY ALL),
dcr AS (SELECT dc.*, year(dt) AS Year, (SELECT avg(Rate) FROM ExchangeRate e WHERE e.CurrencyCode = dc.CurrencyCode
                       AND e."Date" = (SELECT max("Date") FROM ExchangeRate x WHERE x.CurrencyCode = dc.CurrencyCode AND x."Date" <= dc.dt)) AS rate
        FROM dc),
u AS (SELECT Category, Year, sum(amt * rate) AS usd FROM dcr GROUP BY ALL),
r AS (SELECT c.Category, cur.usd AS cu, py.usd AS pu FROM Category c
      LEFT JOIN u cur ON cur.Category = c.Category AND cur.Year = 2024 LEFT JOIN u py ON py.Category = c.Category AND py.Year = 2023)
SELECT Category, cu, pu, (cu - pu) / NULLIF(pu, 0) FROM r WHERE cu IS NOT NULL OR pu IS NOT NULL ORDER BY Category
