-- NETWORKDAYS: days from start to end (counted negative when reversed) off the weekend and the holidays
-- weekend 1 = Sat+Sun, 7 = Fri+Sat, 11 = Sunday only (isodow: Mon 1 .. Sun 7)
WITH nd(s, e, wk, hol) AS (VALUES
  (DATE '2024-01-01', DATE '2024-01-31', [6, 7], []::DATE[]),
  (DATE '2024-01-01', DATE '2024-01-31', [5, 6], []::DATE[]),
  (DATE '2024-01-01', DATE '2024-01-31', [7], []::DATE[]),
  (DATE '2024-01-01', DATE '2024-01-31', [6, 7], [DATE '2024-01-01', DATE '2024-01-06']),
  (DATE '2024-01-31', DATE '2024-01-01', [6, 7], []::DATE[]),
  (DATE '2024-01-06', DATE '2024-01-06', [6, 7], []::DATE[])),
r AS (SELECT row_number() OVER () AS i,
  (CASE WHEN e < s THEN -1 ELSE 1 END) * (SELECT count(*) FROM range(least(s, e), greatest(s, e) + INTERVAL 1 DAY, INTERVAL 1 DAY) t(d)
    WHERE NOT list_contains(wk, isodow(d)) AND NOT list_contains(hol, d::DATE)) AS n FROM nd)
SELECT max(n) FILTER (i = 1), max(n) FILTER (i = 2), max(n) FILTER (i = 3), max(n) FILTER (i = 4), max(n) FILTER (i = 5), max(n) FILTER (i = 6) FROM r
