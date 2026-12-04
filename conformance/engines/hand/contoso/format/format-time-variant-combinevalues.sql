-- A TIME is a datetime on 1899-12-30: as text its time alone (h:nn:ss AM/PM); a date plus a time
-- in General Date; FORMAT of the number branch; a serial number with a date pattern; COMBINEVALUES
-- joins each value as text (1/3 as the general number, the date as M/D/YYYY, TRUE)
WITH v AS (
  SELECT DATE '1899-12-30' + TIME '13:05:00' AS tm,
    DATE '2024-01-05' + TIME '13:05:00' AS dt,
    DATE '1899-12-30' + 45296 AS sd
)
SELECT
  strftime(tm, '%-I:%M:%S %p'),
  strftime(tm, '%H:%M'),
  CASE WHEN dt::TIME = TIME '00:00:00' THEN strftime(dt, '%-m/%-d/%Y') ELSE strftime(dt, '%-m/%-d/%Y %-I:%M:%S %p') END,
  printf('%.2f', round(CASE WHEN 1 = 1 THEN 1.5 END::DECIMAL(38, 10), 2)),
  strftime(sd, '%d/%m/%Y'),
  concat_ws(',', printf('%.15G', 1 / 3), strftime(DATE '2024-01-05', '%-m/%-d/%Y'), upper(CAST(true AS VARCHAR)))
FROM v
