WITH e AS (SELECT "Id", "Clock" AS c, TIMESTAMP '1899-12-30 00:00:00' AS z FROM "Edge" WHERE "Clock" IS NOT NULL)
SELECT "Id", date_diff('hour', z, c) AS hours, date_diff('minute', z, c) AS minutes,
  date_diff('second', z, c) AS seconds, date_diff('day', z, c) AS days
FROM e ORDER BY "Id"
