-- Average MW and Price seen: AVERAGE of a fixed decimal column is a fixed decimal (4 places)
-- [Average MW] / IF([Price seen] == 0, BLANK, [Price seen]); x / BLANK = infinity unless x is blank
SELECT DUID, CASE WHEN round(avg(mw), 4) IS NULL THEN NULL
  WHEN round(avg(price), 4) IS NULL OR round(avg(price), 4) = 0 THEN CASE WHEN round(avg(mw), 4) > 0 THEN 'Infinity'::DOUBLE WHEN round(avg(mw), 4) < 0 THEN '-Infinity'::DOUBLE ELSE 'NaN'::DOUBLE END
  ELSE round(avg(mw), 4)::DOUBLE / round(avg(price), 4) END AS r
FROM fct_summary GROUP BY DUID
