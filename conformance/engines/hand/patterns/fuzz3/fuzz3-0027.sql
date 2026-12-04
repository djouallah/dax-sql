-- m0: PARALLELPERIOD +1 quarter of every date, kept to the Date table: its years joined with ','.
-- m1: INDEX 1 of ALL(Currency) is the blank row, which filters neither Date nor Budget: every day of
-- every month is selected, so the budget at valid grain is the whole budget; divided by the average
-- on hand (Inventory is not filtered by Currency) when the Australian Dollar has customers, else 0.
WITH b AS (SELECT date_trunc('quarter', min(Date) + INTERVAL 3 MONTH) AS lo,
                  date_trunc('quarter', max(Date) + INTERVAL 3 MONTH) + INTERVAL 3 MONTH AS hi FROM "Date"),
yrs AS (SELECT DISTINCT Year FROM "Date", b WHERE Date >= lo AND Date < hi),
aud AS (SELECT count(DISTINCT s.CustomerKey) AS n FROM Sales s JOIN Currency c ON c.CurrencyCode = s.CurrencyCode
        WHERE c.Currency = 'Australian Dollar'),
den AS (SELECT CASE WHEN n > 0 THEN (SELECT avg("On Hand") FROM Inventory) ELSE 0 END AS d FROM aud)
SELECT (SELECT length(string_agg(Year::VARCHAR, ',')) FROM yrs),
       (SELECT sum(Budget) FROM Budget)::DOUBLE / NULLIF(den.d, 0)
FROM den
