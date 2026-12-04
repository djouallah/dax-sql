-- Product x Brand combinations (and Product's blank row): m0 = COUNTROWS(Customer) (Product does
-- not filter Customer), never blank; m1 = MIN(Net Price) of the product's sales by the title second
-- in ALL(Employee[Title]) ordered DESC.
WITH t AS (
  SELECT Title FROM (SELECT DISTINCT Title FROM Employee UNION ALL SELECT NULL)
  ORDER BY Title DESC NULLS LAST LIMIT 1 OFFSET 1
)
SELECT pb.Product, pb.Brand, (SELECT count(*) FROM Customer) AS m0,
  (SELECT min(s."Net Price") FROM Sales s JOIN Employee e ON e.EmployeeKey = s.EmployeeKey
   JOIN Product p ON p.ProductKey = s.ProductKey
   WHERE p.Product = pb.Product AND p.Brand = pb.Brand AND e.Title IN (SELECT Title FROM t)) AS m1
FROM (SELECT DISTINCT Product, Brand FROM Product) pb
UNION ALL
SELECT NULL, NULL, (SELECT count(*) FROM Customer), NULL
