-- FORMAT of a measure is never blank: every city of Customer, and its blank row (Sales whose
-- customer is not in Customer), with its sales formatted #,##0 (a blank is empty text)
WITH c AS (
  SELECT DISTINCT City FROM Customer
  UNION ALL SELECT NULL
),
s AS (
  SELECT cu.City, sum(s.Amount) AS amt
  FROM Sales s LEFT JOIN Customer cu ON cu.CustomerKey = s.CustomerKey
  GROUP BY cu.City
)
SELECT c.City, coalesce(format('{:,}', round(s.amt::DECIMAL(38, 10), 0)::DECIMAL(38, 0)::HUGEINT), '')
FROM c LEFT JOIN s ON s.City IS NOT DISTINCT FROM c.City
