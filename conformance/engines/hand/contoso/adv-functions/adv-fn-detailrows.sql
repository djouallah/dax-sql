-- No detail rows expression: DETAILROWS is the measure's table's rows in the filter context.
SELECT (SELECT count(*) FROM Sales),
       (SELECT CASE WHEN count(*) > 0 THEN count(*) END FROM Sales s JOIN "Date" d ON d.Date = s.OrderDate WHERE d.Year = 2024)
