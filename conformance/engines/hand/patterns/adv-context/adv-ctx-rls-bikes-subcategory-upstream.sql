-- Role Bikes: Category = Bikes reaches Subcategory, Product, Sales, Budget and Inventory. The role's
-- filter is no filter of the context: CROSSFILTER BOTH on Sales-Customer brings none to Customer.
WITH c AS (SELECT CategoryKey FROM Category WHERE Category = 'Bikes'),
sc AS (SELECT * FROM Subcategory WHERE CategoryKey IN (SELECT CategoryKey FROM c)),
p AS (SELECT * FROM Product WHERE SubcategoryKey IN (SELECT SubcategoryKey FROM sc))
SELECT (SELECT count(*) FROM sc), (SELECT count(*) FROM p),
  (SELECT sum(Budget) FROM Budget WHERE CategoryKey IN (SELECT CategoryKey FROM c)),
  (SELECT NULLIF(count(*), 0) FROM Inventory WHERE ProductKey IN (SELECT ProductKey FROM p)),
  (SELECT count(*) FROM Customer),
  (SELECT count(*) FROM Customer)
