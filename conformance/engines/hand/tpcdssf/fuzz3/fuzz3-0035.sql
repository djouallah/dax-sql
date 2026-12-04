-- the first 4 characters of the ship-mode types joined, ascending: their length, for every city
-- (Direct Lake: neither store nor ship_mode has a blank row; the city's measure reads no fact)
SELECT c.s_city,
  (SELECT length(left(upper(COALESCE(string_agg(sm_type, '|' ORDER BY sm_type), '')), 4))
   FROM (SELECT DISTINCT sm_type FROM ship_mode)) AS m0
FROM (SELECT DISTINCT s_city FROM store) c
