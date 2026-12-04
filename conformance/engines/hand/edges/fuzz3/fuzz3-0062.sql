-- StoreProfile does not reach Product: each format counts every distinct product name (a blank
-- name counts as one value). The formats: stored values, the blank (stored or blank row)
WITH f AS (SELECT DISTINCT Format FROM StoreProfile UNION SELECT NULL),
n AS (SELECT count(DISTINCT Product) + max(CASE WHEN Product IS NULL THEN 1 ELSE 0 END) AS n FROM Product),
r AS (SELECT f.Format, n.n AS m0 FROM f, n WHERE n.n IS NOT NULL)
SELECT Format, m0 FROM r
QUALIFY rank() OVER (ORDER BY m0 DESC) <= 4
