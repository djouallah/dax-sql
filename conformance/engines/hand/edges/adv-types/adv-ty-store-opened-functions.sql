-- date functions of a blank date are blank
SELECT StoreKey, CAST(Opened + INTERVAL 12 MONTH AS TIMESTAMP), CAST(last_day(Opened) AS TIMESTAMP), year(Opened),
  date_diff('year', Opened, DATE '2024-12-31'), isodow(Opened), length(coalesce(Store, '')),
  length(regexp_replace(trim(coalesce(Store, ''), ' '), ' +', ' ', 'g'))
FROM Store
ORDER BY StoreKey
