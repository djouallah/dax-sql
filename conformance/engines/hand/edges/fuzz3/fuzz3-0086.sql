-- SUMMARIZECOLUMNS('Adjust'[Adjust], m0): no product filter, so SELECTEDVALUE(Product[Product]) is
-- blank and m0 = AVERAGE(Sales[Quantity]), not a measure reference: the calculation items leave it
-- alone, the same for every item.
WITH items AS (SELECT * FROM (VALUES ('Current'), ('PY'), ('YTD'), ('Shipped'), ('Per Customer')) v(item)),
m AS (SELECT avg("Quantity") AS m0 FROM Sales)
SELECT i.item, m.m0 FROM items i, m WHERE m.m0 IS NOT NULL
