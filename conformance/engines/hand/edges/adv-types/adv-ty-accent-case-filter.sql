-- a filter's text equality in the storage engine: ASCII letters case-insensitive, any other letter
-- (accented, macron) compared as is, so its case and its accent both count; no rows: blank
WITH f AS (SELECT 'ABCDEFGHIJKLMNOPQRSTUVWXYZ' AS up, 'abcdefghijklmnopqrstuvwxyz' AS lo)
SELECT
  (SELECT NULLIF(count(*), 0) FROM Product, f WHERE translate(Brand, up, lo) = translate('ünïcorn', up, lo)),
  (SELECT NULLIF(count(*), 0) FROM Product, f WHERE translate(Brand, up, lo) = translate('unicorn', up, lo)),
  (SELECT NULLIF(count(*), 0) FROM Product, f WHERE translate(Color, up, lo) = translate('CÉLADON', up, lo)),
  (SELECT NULLIF(count(*), 0) FROM Product, f WHERE translate(Color, up, lo) = translate('celadon', up, lo)),
  (SELECT NULLIF(count(*), 0) FROM Customer, f WHERE translate(City, up, lo) = translate('MALMÖ', up, lo)),
  (SELECT NULLIF(count(*), 0) FROM Customer, f WHERE translate(City, up, lo) = translate('malmo', up, lo)),
  (SELECT NULLIF(count(*), 0) FROM Customer, f WHERE translate(City, up, lo) = translate('ōsaka', up, lo))
