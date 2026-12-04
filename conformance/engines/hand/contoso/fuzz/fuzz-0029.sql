-- Alice, years other than 2024 (the blank year's included): distinct categories; her orders; her sales.
WITH f AS (SELECT s.* FROM Sales s JOIN Customer cu ON cu.CustomerKey = s.CustomerKey JOIN "Date" d ON d."Date" = s.OrderDate
           WHERE cu.Customer IN ('zz-none', 'Alice') AND (d.Year <> 2024)),
r AS (SELECT (SELECT count(DISTINCT Category) FROM Category) AS m0,
             (SELECT nullif(count(*), 0) FROM f) AS m1,
             (SELECT max(v) FROM (SELECT sum(f.Amount) AS v FROM f JOIN Customer cu ON cu.CustomerKey = f.CustomerKey GROUP BY cu.Customer)) AS m2)
SELECT * FROM r WHERE m0 IS NOT NULL OR m1 IS NOT NULL OR m2 IS NOT NULL
