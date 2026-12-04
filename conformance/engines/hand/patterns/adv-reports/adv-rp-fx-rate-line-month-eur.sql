-- Currency EUR, by Year Month: the rate on the last date with a rate up to the month's end, and the average over
-- the month's days of each day's last known rate.
WITH r AS (SELECT "Date" AS d, avg(Rate) AS rate FROM ExchangeRate WHERE CurrencyCode = 'EUR' GROUP BY 1),
daily AS (SELECT dd."Date" AS d, dd."Year Month" AS ym,
            (SELECT rate FROM r WHERE r.d = (SELECT max(r2.d) FROM r r2 WHERE r2.d <= dd."Date")) AS rate
          FROM "Date" dd)
SELECT ym, (SELECT rate FROM daily x WHERE x.d = max(daily.d)), avg(rate)
FROM daily GROUP BY ym
HAVING (SELECT rate FROM daily x WHERE x.d = max(daily.d)) IS NOT NULL OR avg(rate) IS NOT NULL
ORDER BY ym
