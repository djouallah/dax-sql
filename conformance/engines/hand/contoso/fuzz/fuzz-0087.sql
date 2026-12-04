-- Per quarter (with the blank row): the largest return over the products' count,
-- top 2.
WITH q AS (SELECT DISTINCT Quarter FROM "Date" UNION ALL SELECT NULL),
     r AS (SELECT q.Quarter,
             (SELECT max(r.ReturnQty) FROM Returns r JOIN "Date" d ON d."Date" = r."Date"
               WHERE d.Quarter IS NOT DISTINCT FROM q.Quarter) / (SELECT count(*) FROM Product) AS m0
           FROM q)
SELECT * FROM r WHERE m0 IS NOT NULL ORDER BY m0 DESC LIMIT 2
