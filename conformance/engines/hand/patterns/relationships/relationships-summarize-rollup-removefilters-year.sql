-- Country by year with a year subtotal per country: on the year rows the group's sales, on the subtotal the country's.
WITH s AS (SELECT cu.Country, d.Year, s.Quantity * s."Net Price" AS a
      FROM Sales s LEFT JOIN Customer cu USING (CustomerKey) LEFT JOIN "Date" d ON d.Date = s."Order Date")
SELECT Country, Year, sum(a), sum(a), GROUPING(Year) = 1 FROM s GROUP BY GROUPING SETS ((Country, Year), (Country))
ORDER BY Country NULLS FIRST, Year NULLS FIRST
