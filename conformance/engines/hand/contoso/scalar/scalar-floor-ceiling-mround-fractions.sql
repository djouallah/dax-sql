-- FLOOR / CEILING / MROUND to a multiple: the quotient taken to the nearest whole number when it is
-- within binary noise of one, then floored / ceiled / rounded (half away from zero), times the multiple.
WITH x(i, v, m) AS (VALUES (1, 0.3::DOUBLE, 0.1::DOUBLE), (2, 0.7, 0.1), (3, 0.35, 0.1), (4, 1.2, 0.4), (5, 0.6, 0.2),
                           (6, 1.15, 0.1), (7, -0.3, -0.1), (8, 2.4, 0.8), (9, 7.5, 2.5)),
q AS (SELECT i, m, round(v / m, 9) AS q FROM x),
r AS (SELECT i, floor(q) * m AS fl, ceil(q) * m AS ce, round(q) * m AS mr FROM q)
SELECT (SELECT fl FROM r WHERE i = 1), (SELECT ce FROM r WHERE i = 2), (SELECT mr FROM r WHERE i = 3), (SELECT fl FROM r WHERE i = 4),
       (SELECT ce FROM r WHERE i = 5), (SELECT mr FROM r WHERE i = 6), (SELECT fl FROM r WHERE i = 7), (SELECT ce FROM r WHERE i = 8),
       (SELECT mr FROM r WHERE i = 9)
