-- By category: sum over cities and colors of the best year's sales; the category's sales.
WITH f AS (SELECT s.Amount, c.Category, cu.City, p.Color, d.Year FROM Sales s
           JOIN Product p ON p.ProductKey = s.ProductKey LEFT JOIN Category c ON c.CategoryKey = p.CategoryKey
           LEFT JOIN Customer cu ON cu.CustomerKey = s.CustomerKey JOIN "Date" d ON d.Date = s.OrderDate),
g AS (SELECT Category, City, Color, Year, sum(Amount) AS v FROM f GROUP BY ALL),
m AS (SELECT Category, City, Color, max(v) AS v FROM g GROUP BY ALL)
SELECT Category, sum(v), (SELECT sum(Amount) FROM f WHERE f.Category = m.Category) FROM m GROUP BY Category ORDER BY Category
