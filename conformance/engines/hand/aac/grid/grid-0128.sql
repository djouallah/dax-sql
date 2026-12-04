-- x / BLANK in DAX: BLANK counts as 0, so a non-zero count over it is infinity
SELECT DUID,
  CASE WHEN sum(RegCapMW) IS NULL OR sum(RegCapMW) = 0 THEN CASE WHEN count(*) > 0 THEN 'Infinity'::DOUBLE END
       ELSE count(*)::DOUBLE / sum(RegCapMW) END AS r
FROM dim_duid GROUP BY DUID
