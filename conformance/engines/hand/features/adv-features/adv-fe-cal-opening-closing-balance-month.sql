-- OPENINGBALANCEMONTH: the quantity on the last date of the previous month of the calendar's
-- sequence; CLOSINGBALANCEMONTH: on the last date of the month. Date's blank row is a period, the
-- first of the sequence.
WITH dd AS (SELECT "Date", "Month" FROM "Date" UNION ALL SELECT NULL, NULL),
d AS (SELECT *, dense_rank() OVER (ORDER BY "Month" NULLS FIRST) AS mi FROM dd),
q AS (SELECT "Date", sum(Quantity) AS qty FROM Sales GROUP BY 1),
m AS (SELECT "Month", mi, max("Date") AS last_d FROM d GROUP BY ALL),
r AS (
  SELECT m."Month",
    (SELECT sum(qty) FROM q JOIN d USING ("Date") WHERE d.mi = m.mi) AS qty,
    (SELECT qty FROM q JOIN m p ON q."Date" = p.last_d WHERE p.mi = m.mi - 1) AS opening,
    (SELECT qty FROM q WHERE q."Date" = m.last_d) AS closing
  FROM m)
SELECT * FROM r WHERE COALESCE(qty, opening, closing) IS NOT NULL
ORDER BY "Month" NULLS FIRST
