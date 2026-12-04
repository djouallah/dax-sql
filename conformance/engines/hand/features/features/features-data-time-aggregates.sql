SELECT MIN("Clock") AS min, MAX("Clock") AS max,
  AVG(epoch("Clock" - TIMESTAMP '1899-12-30 00:00:00') / 86400.0) AS avg,
  COUNT("Clock") AS count,
  COUNT(DISTINCT "Clock") + MAX(CASE WHEN "Clock" IS NULL THEN 1 ELSE 0 END) AS "distinct"
FROM "Edge"
