-- m0: ROUND(ABS(AVERAGE(Quantity)), 2); m1: SUM(Sales[Quantity]) (no context transition) once per
-- month that has inventory rows.
SELECT
  round(abs((SELECT avg(Quantity) FROM Sales)), 2) AS m0,
  (SELECT count(DISTINCT d.Month) FROM Inventory i JOIN "Date" d ON d."Date" = i."Date")
    * (SELECT sum(Quantity) FROM Sales) AS m1
