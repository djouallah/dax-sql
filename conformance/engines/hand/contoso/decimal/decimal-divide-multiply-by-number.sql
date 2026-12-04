-- A fixed decimal measure by color divided by 7 (DIVIDE and /), times 1/3 and times 3: each a
-- fixed decimal rounded to 4 places.
SELECT p.Color,
       round(sum(s.Amount) / 7, 4)::DECIMAL(19, 4),
       round(sum(s.Amount) / 7, 4)::DECIMAL(19, 4),
       round(sum(s.Amount)::DOUBLE * (1.0 / 3), 4)::DECIMAL(19, 4),
       (3 * sum(s.Amount))::DECIMAL(19, 4)
FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey
GROUP BY p.Color
