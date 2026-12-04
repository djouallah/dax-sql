-- By fiscal year and quarter: sales from the July 1 before the last date to it, and the days of
-- the calendar quarter of the last date up to it, in the date table.
WITH g AS (SELECT "Fiscal Year" AS fy, "Fiscal Quarter" AS fq, max("Date") AS e FROM "Date" GROUP BY ALL),
b AS (SELECT *, CASE WHEN month(e) > 6 THEN make_date(year(e), 7, 1) ELSE make_date(year(e) - 1, 7, 1) END AS y0,
             date_trunc('quarter', e)::DATE AS q0 FROM g),
r AS (SELECT fy, fq,
        (SELECT sum(Quantity * "Net Price") FROM Sales s JOIN "Date" d ON d."Date" = s."Order Date" WHERE d."Date" BETWEEN b.y0 AND b.e) AS ytd,
        (SELECT nullif(count(*), 0) FROM "Date" d WHERE d."Date" BETWEEN b.q0 AND b.e) AS qtddays
      FROM b)
SELECT * FROM r WHERE ytd IS NOT NULL OR qtddays IS NOT NULL ORDER BY fy, fq
