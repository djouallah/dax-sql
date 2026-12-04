SELECT "Id",
  COALESCE(strftime("Clock", '%-I:%M %p'), '') AS ampm,
  COALESCE(strftime("Clock", '%-I:%M:%S %p'), '') AS general,
  COALESCE(strftime("Clock", '%H:%M'), '') AS short_time,
  't=' || COALESCE(strftime("Clock", '%-I:%M:%S %p'), '') AS concat
FROM "Edge" ORDER BY "Id"
