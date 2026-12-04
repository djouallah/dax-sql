-- YTD item by year and category: the year's sales (YTD through the year's end) and its share of the
-- year's sales over all categories (ALLSELECTED drops the category; the item's dates stay).
WITH f AS (SELECT s.Amount, d.Year, c.Category FROM Sales s JOIN "Date" d ON d.Date = s.OrderDate
           JOIN Product p ON p.ProductKey = s.ProductKey JOIN Category c ON c.CategoryKey = p.CategoryKey),
g AS (SELECT Year, Category, sum(Amount) AS v FROM f GROUP BY ALL),
y AS (SELECT d.Year, sum(s.Amount) AS t FROM Sales s JOIN "Date" d ON d.Date = s.OrderDate GROUP BY ALL)
SELECT g.Year, Category, v, v / t FROM g JOIN y USING (Year) ORDER BY g.Year, Category
