-- en-GB like en-US; es-ES: point groups and decimal comma; de-CH: right single quote groups, decimal point;
-- the Spanish month name
WITH v AS (SELECT format('{:,.2f}', 1234.5::DOUBLE) AS n, DATE '2024-03-05' AS d)
SELECT n,
       replace(replace(replace(n, ',', '#'), '.', ','), '#', '.'),
       replace(n, ',', chr(8217)),
       ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'][month(d)]
FROM v
