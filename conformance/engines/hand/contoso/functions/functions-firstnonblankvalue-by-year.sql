-- Per year: the sales of the year's first and last dates that have sales.
WITH d AS (SELECT dt.Year, dt.Date, sum(s.Amount) AS amt
           FROM "Date" dt JOIN Sales s ON s.OrderDate = dt.Date
           GROUP BY dt.Year, dt.Date)
SELECT Year, arg_min(amt, Date), arg_max(amt, Date) FROM d GROUP BY Year ORDER BY Year
