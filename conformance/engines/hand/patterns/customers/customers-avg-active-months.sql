-- Per country and year: the average over buying customers of their distinct months with sales.
WITH pc AS (
  SELECT c.Country, d.Year, s.CustomerKey, count(DISTINCT d.YearMonth) AS months
  FROM Sales s JOIN Customer c ON c.CustomerKey = s.CustomerKey JOIN "Date" d ON d.Date = s."Order Date"
  GROUP BY ALL)
SELECT Country, Year, avg(months) FROM pc GROUP BY ALL ORDER BY Country, Year
