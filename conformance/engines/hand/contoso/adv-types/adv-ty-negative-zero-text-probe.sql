-- decimals as text: up to 15 significant digits, a negative zero keeps its sign; an integer zero has none
WITH p AS (SELECT min(Price) AS mp FROM Product)
SELECT printf('%.15g', -0.0::DOUBLE),
       CAST(-0 AS BIGINT)::VARCHAR,
       printf('%.15g', 0::DOUBLE * -1.5::DOUBLE),
       printf('%.15g', -1::DOUBLE / 1e308::DOUBLE / 1e308::DOUBLE),
       printf('%.15g', mp * 0 * -1.0::DOUBLE),
       1 / -0.0::DOUBLE,
       length(printf('%.15g', 0.0::DOUBLE - 0.0::DOUBLE)),
       printf('%.15g', -(mp - 20.0::DOUBLE))
FROM p
