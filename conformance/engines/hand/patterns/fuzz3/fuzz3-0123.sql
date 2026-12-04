-- The quarter (Date's blank row too) of smallest budget, a blank budget as 0 (the blank row: no month).
WITH q AS (SELECT Quarter FROM "Date" UNION SELECT NULL),
     b AS (SELECT q.Quarter, coalesce((SELECT sum(Budget)::DOUBLE FROM Budget WHERE YearMonth IN
              (SELECT YearMonth FROM "Date" d WHERE d.Quarter = q.Quarter)), 0) AS v FROM q)
SELECT * FROM b WHERE v = (SELECT min(v) FROM b)
