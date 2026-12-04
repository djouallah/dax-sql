-- FORMAT with a locale: fr-FR groups with a no-break space and a decimal comma, de-DE with "." and ",";
-- the day and month names are the locale's
WITH a AS (SELECT sum("Amount")::DOUBLE AS amt, sum("Cost")::DOUBLE AS cost FROM "Sales"),
b AS (SELECT *, format('{:,.2f}', round(amt, 2)) AS us, (amt - cost) / amt AS mp, DATE '2024-02-29' AS d FROM a)
SELECT
  replace(replace(replace(us, ',', '#'), '.', ','), '#', chr(160)) AS fr,
  replace(replace(replace(us, ',', '#'), '.', ','), '#', '.') AS de,
  us,
  (['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'])[dayofweek(d) + 1] || ' ' || day(d) || ' ' ||
    (['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'])[month(d)] || ' ' || year(d) AS fr_date,
  (['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'])[dayofweek(d) + 1] || ', ' || day(d) || '. ' ||
    (['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'])[month(d)] || ' ' || year(d) AS de_date,
  replace(format('{:.1f}', round(mp * 100, 1)), '.', ',') || '%' AS fr_pct,
  '¥' || format('{:,.0f}', round(8393.75, 0)) AS ja
FROM b
