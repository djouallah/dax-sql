-- Cities of Barrow County whose name contains "on" (case-insensitive SEARCH).
SELECT DISTINCT ca_city FROM customer_address
WHERE ca_county = 'Barrow County' AND strpos(lower(ca_city), 'on') >= 1
ORDER BY lower(ca_city)
