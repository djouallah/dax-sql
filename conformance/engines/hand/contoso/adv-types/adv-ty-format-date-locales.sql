-- dates by culture: en-GB dd/MM/yyyy, de-DE dddd, d. MMMM yyyy and HH:mm:ss, ja-JP yyyy/MM/dd with
-- English month names, es-ES day names
WITH d AS (SELECT TIMESTAMP '2024-03-05 00:00:00' AS dt, TIMESTAMP '2024-03-05 19:08:00' AS ts,
  ['Januar','Februar','März','April','Mai','Juni','Juli','August','September','Oktober','November','Dezember'] AS de_m,
  ['Sonntag','Montag','Dienstag','Mittwoch','Donnerstag','Freitag','Samstag'] AS de_d,
  ['domingo','lunes','martes','miércoles','jueves','viernes','sábado'] AS es_d)
SELECT
  strftime(dt, '%d/%m/%Y'),
  de_d[dayofweek(dt) + 1] || ', ' || day(dt) || '. ' || de_m[month(dt)] || ' ' || year(dt),
  strftime(dt, '%B'),
  es_d[dayofweek(dt) + 1],
  strftime(ts, '%d/%m/%Y %H:%M:%S'),
  strftime(dt, '%Y/%m/%d'),
  strftime(ts, '%H:%M:%S')
FROM d
