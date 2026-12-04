-- Role Bikes: Category = "Bikes" filters Subcategory, Product, Sales. INDEX(1, ALL(Customer[Gender])
-- ascending) is the blank row of Customer (blank sorts first): no customer, AVERAGE is BLANK.
WITH g AS (SELECT DISTINCT Gender FROM Customer UNION ALL SELECT NULL),
     first_g AS (SELECT Gender FROM g ORDER BY Gender ASC NULLS FIRST LIMIT 1),
     s AS (SELECT s.*, p.Product, c.City FROM Sales s JOIN Product p USING (ProductKey)
           JOIN Subcategory sc USING (SubcategoryKey) JOIN Category k USING (CategoryKey)
           JOIN Customer c USING (CustomerKey) WHERE k.Category = 'Bikes')
SELECT x.Product, x.City,
  (SELECT avg(y."Net Price") FROM s y JOIN Customer c USING (CustomerKey)
   WHERE y.Product = x.Product AND y.City = x.City AND c.Gender = (SELECT Gender FROM first_g))
FROM (SELECT DISTINCT Product, City FROM s) x
