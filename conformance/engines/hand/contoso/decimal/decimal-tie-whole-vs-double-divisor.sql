-- CURRENCY(1.0001) divided by 2 (whole or double): the exact quotient 0.50005 rounded to 4 places,
-- half away from zero (computed on the scaled integer so the tie is exact).
WITH t(x) AS (VALUES (1.0001::DECIMAL(19, 4))),
q AS (SELECT round((x * 10000)::BIGINT / 2.0) / 10000 AS r FROM t)
SELECT r::DECIMAL(19, 4), r::DECIMAL(19, 4), r::DECIMAL(19, 4), r::DECIMAL(19, 4) FROM q
