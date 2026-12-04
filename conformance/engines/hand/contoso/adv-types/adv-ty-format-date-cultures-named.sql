-- named date formats by culture (.NET culture data)
WITH d AS (SELECT TIMESTAMP '2024-03-05 00:00:00' AS dt, TIMESTAMP '2024-03-05 07:08:09' AS ts),
n AS (SELECT dt, ts,
  ['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'] AS es_m,
  ['domingo','lunes','martes','miércoles','jueves','viernes','sábado'] AS es_d,
  ['janvier','février','mars','avril','mai','juin','juillet','août','septembre','octobre','novembre','décembre'] AS fr_m,
  ['dimanche','lundi','mardi','mercredi','jeudi','vendredi','samedi'] AS fr_d FROM d)
SELECT
  strftime(dt, '%d %B %Y'),
  es_d[dayofweek(dt) + 1] || ', ' || day(dt) || ' de ' || es_m[month(dt)] || ' de ' || year(dt),
  year(dt) || '年' || month(dt) || '月' || day(dt) || '日',
  fr_d[dayofweek(dt) + 1] || ' ' || day(dt) || ' ' || fr_m[month(dt)] || ' ' || year(dt),
  strftime(dt, '%d/%m/%Y'),
  strftime(dt, '%d.%m.%Y'),
  strftime(ts, '%d.%m.%Y %H:%M:%S'),
  strftime(ts, '%Y/%m/%d %-H:%M:%S'),
  strftime(ts, '%-H:%M:%S'),
  strftime(ts, '%-H:%M:%S')
FROM n
