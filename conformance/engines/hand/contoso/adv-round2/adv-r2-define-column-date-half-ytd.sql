-- By year and half: sales; year to date through the half's end; the same half a year back.
WITH dd AS (SELECT *, CASE WHEN Month <= 6 THEN 'H1' ELSE 'H2' END AS Half FROM "Date"),
f AS (SELECT s.Amount, dd.Year, dd.Half FROM Sales s JOIN dd ON dd.Date = s.OrderDate),
yh AS (SELECT DISTINCT Year, Half FROM dd),
r AS (SELECT yh.Year, yh.Half,
        (SELECT sum(Amount) FROM f WHERE f.Year = yh.Year AND f.Half = yh.Half) AS sales,
        (SELECT sum(Amount) FROM f WHERE f.Year = yh.Year AND f.Half <= yh.Half) AS ytd,
        (SELECT sum(Amount) FROM f WHERE f.Year = yh.Year - 1 AND f.Half = yh.Half) AS py FROM yh)
SELECT * FROM r WHERE sales IS NOT NULL OR ytd IS NOT NULL OR py IS NOT NULL ORDER BY Year, Half
