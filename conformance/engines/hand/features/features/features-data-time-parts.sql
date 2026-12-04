WITH e AS (SELECT *, COALESCE("Clock", TIMESTAMP '1899-12-30 00:00:00') AS c FROM "Edge")
SELECT "Id", "Clock", hour("Clock") AS h, minute("Clock") AS m, second("Clock") AS s,
  CASE WHEN "Clock" IS NULL THEN '' ELSE strftime("Clock", '%H:%M:%S') END AS fmt,
  CASE WHEN "Clock" IS NULL THEN '' ELSE strftime("Clock", '%-I:%M:%S %p') END AS long_time,
  year("Clock") AS year
FROM e ORDER BY "Id"
