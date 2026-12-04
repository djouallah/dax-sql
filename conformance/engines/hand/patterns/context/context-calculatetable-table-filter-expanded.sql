-- FILTER(Sales, ...) is evaluated outside the year filter: the colors of every line of 6 or more.
SELECT DISTINCT p.Color FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey WHERE s.Quantity >= 6
