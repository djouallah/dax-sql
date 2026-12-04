-- a fixed decimal times or divided by a number stays a fixed decimal (4 places, per row); AVERAGE too
SELECT sum("List Price"), CAST(avg("List Price") AS DECIMAL(18, 4)), sum(CAST("List Price" / 3 AS DECIMAL(18, 4))),
  sum(CAST("List Price" * 1.5 AS DECIMAL(18, 4))), round(sum("List Price"), 2),
  CAST(avg(CAST("List Price" / 7 AS DECIMAL(18, 4))) AS DECIMAL(18, 4)), min(CAST("List Price" / 7 AS DECIMAL(18, 4)))
FROM Product
