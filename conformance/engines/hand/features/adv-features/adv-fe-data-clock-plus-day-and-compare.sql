-- datetimes are OLE serials (days since 1899-12-30): before day 0 the time part counts forward from the day,
-- so 1899-12-30 00:00:00 minus a second is -1/86400, read back as 1899-12-30 00:00:01
WITH e AS (
  SELECT "Id", "Clock",
    epoch("Clock" - TIMESTAMP '1899-12-30 00:00:00') AS secs
  FROM "Edge" WHERE "Clock" IS NOT NULL
),
m AS (
  SELECT *, secs - 1 AS ms,
    trunc((secs - 1) / 86400) AS dpart
  FROM e
),
o AS (
  SELECT *, TIMESTAMP '1899-12-30 00:00:00' + to_days(dpart::INTEGER) + to_seconds(abs((ms - dpart * 86400))::BIGINT) AS minus_second FROM m
)
SELECT "Id", "Clock" + INTERVAL 1 DAY AS plus_day, minus_second,
  "Clock" > TIMESTAMP '1899-12-30 12:00:00' AS after_time_today,
  year(minus_second) AS year_minus
FROM o ORDER BY "Id"
