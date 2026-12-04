-- SUM inside SUMX over Returns' years has no CALCULATE: all sales' quantity once per year.
SELECT round(abs((SELECT avg(Qty) FROM Sales)), 2),
  (SELECT count(DISTINCT d."Year") FROM Returns r LEFT JOIN "Date" d ON d."Date" = r."Date") * (SELECT sum(Qty) FROM Sales)
