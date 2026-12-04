-- Metric parameter (Sales, Margin, Quantity: the model's calculated table) by segment: customers
-- whose value of the picked metric (over all dates) falls in the segment's [Min, Max).
WITH m(Metric, ord) AS (VALUES ('Sales', 0), ('Margin', 1), ('Quantity', 2)),
cv AS (SELECT CustomerKey, sum(Quantity * "Net Price") AS sales,
         sum(Quantity * "Net Price") - sum(Quantity * "Unit Cost") AS margin, sum(Quantity) AS qty
       FROM Sales GROUP BY CustomerKey),
v AS (SELECT m.Metric, m.ord, CASE m.ord WHEN 0 THEN cv.sales WHEN 1 THEN cv.margin ELSE cv.qty END AS v
      FROM m CROSS JOIN cv),
r AS (SELECT m.Metric, m.ord, sg.Segment, sg."Segment Order",
  (SELECT NULLIF(count(*), 0) FROM v WHERE v.ord = m.ord AND v.v >= sg."Min Sales" AND v.v < sg."Max Sales") AS n
  FROM m CROSS JOIN Segments sg)
SELECT * FROM r WHERE n IS NOT NULL ORDER BY ord, "Segment Order"
