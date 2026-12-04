-- avg / (avg = 0 ? BLANK : avg); BLANK = 0 in the test, so a blank average divides by BLANK.
WITH g AS (SELECT comm, avg(CAST(comm AS DOUBLE)) AS m FROM emp GROUP BY comm)
SELECT comm,
  CASE WHEN coalesce(m, 0) = 0 THEN
         CASE WHEN m IS NULL THEN NULL WHEN m = 0 THEN 'NaN'::DOUBLE ELSE m / 0.0 END
       ELSE m / m END
FROM g
