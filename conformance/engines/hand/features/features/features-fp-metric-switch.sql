-- Metric per parameter row: Sales Amount (0), Total Quantity (1), Margin (2)
WITH m AS (SELECT * FROM (VALUES ('Amount', 0), ('Quantity', 1), ('Margin', 2)) AS m(metric, ord)),
t AS (SELECT SUM(Amount) AS amt, SUM(Quantity) AS qty, SUM(Amount) - SUM(Cost) AS margin FROM Sales)
SELECT m.ord, m.metric, CASE m.ord WHEN 0 THEN t.amt WHEN 1 THEN t.qty WHEN 2 THEN t.margin END AS v
FROM m, t ORDER BY m.ord;
WITH m AS (SELECT * FROM (VALUES ('Amount', 0), ('Quantity', 1), ('Margin', 2)) AS m(metric, ord)),
t AS (SELECT SUM(Amount) AS amt, SUM(Quantity) AS qty, SUM(Amount) - SUM(Cost) AS margin FROM Sales)
-- none selected: SELECTEDVALUE is blank, which SWITCH matches to none of its values: blank
SELECT CASE (SELECT CASE WHEN count(*) = 1 THEN max(ord) END FROM m) WHEN 0 THEN t.amt WHEN 1 THEN t.qty WHEN 2 THEN t.margin END AS v
FROM t
