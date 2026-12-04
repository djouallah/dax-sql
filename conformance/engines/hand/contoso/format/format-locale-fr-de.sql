-- FORMAT with a locale: fr-FR groups thousands with a no-break space and writes a decimal comma, de-DE
-- groups with a point; a French date with French day and month names
WITH v AS (SELECT format('{:,.2f}', 1234567.891::DOUBLE) AS n, DATE '2024-03-05' AS d)
SELECT
  replace(replace(replace(n, ',', '#'), '.', ','), '#', chr(160)),
  replace(replace(replace(n, ',', '#'), '.', ','), '#', '.'),
  ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'][dayofweek(d) + 1] || ' ' || day(d) || ' '
    || ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'][month(d)]
    || ' ' || year(d)
FROM v
