WITH t(Value1, Value2) AS (VALUES ('a', 1), ('b', 1), ('c', 0)),
r AS (SELECT *, rank() OVER (ORDER BY Value2 DESC) AS rk FROM t)
SELECT Value1, Value2 FROM r WHERE rk <= 1
