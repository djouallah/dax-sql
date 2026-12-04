-- under the Retail role (Customer: Segment = Retail; Sales: the lines of those customers), by Year
-- Month (Date's blank row too): lines, the customers of those lines, and the role's customers
-- with no line that month (never blank, so every month is there)
WITH cust AS (
  SELECT CustomerKey FROM Customer WHERE Segment = 'Retail'
), o AS (
  SELECT d."Year Month", s.CustomerKey
  FROM Sales AS s JOIN cust USING (CustomerKey) LEFT JOIN "Date" AS d ON d."Date" = s."Order Date"
), months AS (
  SELECT DISTINCT "Year Month" FROM "Date" UNION SELECT NULL
), r AS (
  SELECT m."Year Month",
    (SELECT nullif(COUNT(*), 0) FROM o WHERE o."Year Month" IS NOT DISTINCT FROM m."Year Month") AS lines,
    (SELECT nullif(COUNT(DISTINCT CustomerKey), 0) FROM o WHERE o."Year Month" IS NOT DISTINCT FROM m."Year Month") AS active,
    (SELECT nullif(COUNT(*), 0) FROM cust WHERE CustomerKey NOT IN (SELECT CustomerKey FROM o WHERE o."Year Month" IS NOT DISTINCT FROM m."Year Month")) AS inactive
  FROM months AS m
)
SELECT * FROM r
WHERE lines IS NOT NULL OR active IS NOT NULL OR inactive IS NOT NULL
ORDER BY "Year Month" NULLS FIRST
