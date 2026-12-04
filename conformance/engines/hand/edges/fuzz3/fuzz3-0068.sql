-- TOPN(1, SUMMARIZECOLUMNS(Store[Store], m0), [m0], ASC): Store does not filter Date, so m0 is the
-- same for every store: VALUES(Date[Year]) (with Date's blank row, first in ASC order) joined by
-- '|', its first 6 characters' length. TOPN keeps every row tied with the first.
WITH y AS (SELECT DISTINCT "Year" AS yr FROM "Date" UNION ALL SELECT NULL),
m AS (SELECT length(left(upper(string_agg(coalesce(yr::varchar, ''), '|' ORDER BY yr ASC NULLS FIRST)), 6)) AS m0 FROM y),
r AS (SELECT st.store, m.m0 FROM (SELECT "Store" AS store FROM Store UNION SELECT NULL) st, m)
SELECT store, m0 FROM r WHERE m0 = (SELECT min(m0) FROM r)
