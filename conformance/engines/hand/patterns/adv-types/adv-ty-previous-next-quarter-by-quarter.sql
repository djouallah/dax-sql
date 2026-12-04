-- By year and quarter: the previous quarter's, the next quarter's and the next year's sales.
WITH g AS (SELECT DISTINCT Year, Quarter FROM "Date"),
sq AS (SELECT d.Year * 4 + d.Quarter AS qi, sum(Quantity * "Net Price") AS v FROM Sales s JOIN "Date" d ON d."Date" = s."Order Date" GROUP BY ALL),
sy AS (SELECT d.Year, sum(Quantity * "Net Price") AS v FROM Sales s JOIN "Date" d ON d."Date" = s."Order Date" GROUP BY ALL),
r AS (SELECT g.Year, g.Quarter,
        (SELECT v FROM sq WHERE qi = g.Year * 4 + g.Quarter - 1) AS pq,
        (SELECT v FROM sq WHERE qi = g.Year * 4 + g.Quarter + 1) AS nq,
        (SELECT v FROM sy WHERE sy.Year = g.Year + 1) AS ny
      FROM g)
SELECT * FROM r WHERE pq IS NOT NULL OR nq IS NOT NULL OR ny IS NOT NULL ORDER BY Year, Quarter
