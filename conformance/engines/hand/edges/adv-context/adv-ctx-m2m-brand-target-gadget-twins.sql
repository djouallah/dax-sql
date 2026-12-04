-- many-to-many on Brand: a product filter reaches the targets of the brands it holds
WITH t AS (SELECT Brand, SUM(Target) AS v FROM Target GROUP BY Brand)
SELECT
  (SELECT SUM(v) FROM t WHERE Brand IN (SELECT Brand FROM Product WHERE Product = 'Gadget')),
  (SELECT SUM(v) FROM t WHERE Brand IN (SELECT Brand FROM Product WHERE Product = 'Gadget' AND Brand = 'Ünïcorn')),
  (SELECT SUM(v) FROM t WHERE Brand IN (SELECT Brand FROM Product WHERE Color = 'Red')),
  (SELECT SUM(v) FROM t WHERE Brand IS NOT DISTINCT FROM (SELECT Brand FROM Product WHERE ProductKey = 15)),
  (SELECT SUM(v) FROM t)
