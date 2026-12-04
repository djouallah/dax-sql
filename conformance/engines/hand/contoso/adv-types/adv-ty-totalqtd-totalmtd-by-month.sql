-- by the months of 2024: Sales Amount from the quarter's start (qtd) or the month's start (mtd) to the month's last
-- date, and from the quarter's start to the month's end a year back (the whole month, shifted); all-blank months dropped
WITH m AS (SELECT "Month", CAST(min("Date") AS DATE) AS lo, CAST(max("Date") AS DATE) AS hi FROM "Date" WHERE "Year" = 2024 GROUP BY "Month"),
s AS (SELECT CAST(OrderDate AS DATE) AS d, Amount FROM Sales),
r AS (
  SELECT "Month",
    (SELECT sum(Amount) FROM s WHERE d BETWEEN CAST(date_trunc('quarter', hi) AS DATE) AND hi) AS qtd,
    (SELECT sum(Amount) FROM s WHERE d BETWEEN CAST(date_trunc('month', hi) AS DATE) AND hi) AS mtd,
    (SELECT sum(Amount) FROM s WHERE d BETWEEN CAST(date_trunc('quarter', hi - INTERVAL 1 YEAR) AS DATE)
                                          AND last_day(CAST(hi - INTERVAL 1 YEAR AS DATE))) AS pyqtd
  FROM m)
SELECT * FROM r WHERE coalesce(qtd, mtd, pyqtd) IS NOT NULL ORDER BY "Month"
