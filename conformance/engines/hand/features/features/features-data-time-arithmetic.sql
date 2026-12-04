SELECT "Id",
  COALESCE("Clock", TIMESTAMP '1899-12-30 00:00:00') + INTERVAL 1 HOUR AS plus_1h,
  epoch("Clock" - TIMESTAMP '1899-12-30 00:00:00') / 86400.0 AS as_number,
  date_diff('second', TIMESTAMP '1899-12-30 12:00:00', "Clock") AS seconds_from_noon
FROM "Edge" ORDER BY "Id"
