-- DAX comparisons: BLANK equals 0 under =, <>, >=, <=; IN is strict (BLANK matches only BLANK);
-- BLANK + 0 = 0. A column filter in CALCULATE keeps the column's values passing the test.
SELECT
  count(*) FILTER (WHERE coalesce(comm, 0) = 0),
  count(*) FILTER (WHERE coalesce(comm, 0) <> 300),
  count(*) FILTER (WHERE coalesce(comm, 0) = 0),
  count(*) FILTER (WHERE NOT (coalesce(comm, 0) = 0)),
  count(*) FILTER (WHERE comm IS NULL OR comm = 0),
  count(*) FILTER (WHERE NOT (comm IS NOT NULL AND comm IN (300, 500))),
  count(*) FILTER (WHERE coalesce(comm, 0) >= 0 AND coalesce(comm, 0) <= 500),
  count(*) FILTER (WHERE coalesce(comm, 0) + 0 > 0),
  nullif(count(*) FILTER (WHERE coalesce(comm, 0) = 0), 0),
  nullif(count(*) FILTER (WHERE coalesce(comm, 0) <> 300), 0)
FROM emp
