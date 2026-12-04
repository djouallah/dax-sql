-- Every color (ALL, with the blank row), within 2024: its sales; ALLSELECTED gives back all iterated colors.
WITH colors AS (SELECT DISTINCT Color FROM Product UNION SELECT NULL),
     sc AS (SELECT p.Color, s.Amount FROM Sales s JOIN Product p USING (ProductKey) JOIN "Date" d ON d.Date = s.OrderDate WHERE d.Year = 2024)
SELECT co.Color,
  (SELECT sum(Amount) FROM sc WHERE sc.Color IS NOT DISTINCT FROM co.Color),
  (SELECT sum(Amount) FROM sc),
  (SELECT sum(Amount) FROM sc)
FROM colors co
ORDER BY co.Color NULLS FIRST
