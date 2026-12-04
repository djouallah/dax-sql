WITH m AS (SELECT d."Month Name", d."Month Number", SUM(x."Amount") AS a
           FROM "Date" d LEFT JOIN "Sales" x USING ("Date") GROUP BY ALL),
r AS (SELECT *, lag(a) OVER (ORDER BY "Month Name") AS pn, lag(a) OVER (ORDER BY "Month Number") AS pm FROM m)
SELECT "Month Name", "Month Number", a, pn, pm FROM r WHERE COALESCE(a, pn, pm) IS NOT NULL ORDER BY "Month Number"
