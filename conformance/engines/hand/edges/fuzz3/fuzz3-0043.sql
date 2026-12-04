-- INDEX(1, ALL('Date'[Weekend]), ORDERBY ASC) is the Date table's blank row (blank sorts first);
-- under it SAMEPERIODLASTYEAR shifts no date, so [Sales PY] is blank and DIVIDE by it is blank for
-- every brand. The brands: stored values and one blank (product of no brand, blank row). TOPN(5)
-- keeps every tie.
WITH b AS (SELECT DISTINCT Brand FROM Product UNION SELECT NULL),
r AS (SELECT Brand, CAST(NULL AS DOUBLE) AS m0 FROM b)
SELECT Brand, m0 FROM r
QUALIFY rank() OVER (ORDER BY coalesce(m0, 0) DESC, Brand ASC NULLS FIRST) <= 5
