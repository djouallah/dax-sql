-- TIMEVALUE: the time of a text (a date in it dropped, AM / PM read, a date alone midnight) on day 0 (1899-12-30);
-- an hour past 23 is an error, so blank
WITH v(k, s) AS (VALUES ('a', '2024-01-01 13:45'), ('b', '3 PM'), ('c', '1:02:03 PM'), ('d', '25:00'), ('e', '2024-01-01'), ('f', '13:45:00')),
t AS (
  SELECT k, coalesce(
      try_strptime(s, '%Y-%m-%d %H:%M')::TIME, try_strptime(s, '%Y-%m-%d %H:%M:%S')::TIME,
      try_strptime(s, '%I %p')::TIME, try_strptime(s, '%I:%M %p')::TIME, try_strptime(s, '%I:%M:%S %p')::TIME,
      try_strptime(s, '%H:%M')::TIME, try_strptime(s, '%H:%M:%S')::TIME,
      CASE WHEN try_strptime(s, '%Y-%m-%d') IS NOT NULL THEN TIME '00:00:00' END) AS tm
  FROM v),
r AS (SELECT k, CAST(DATE '1899-12-30' + tm AS TIMESTAMP) AS v FROM t)
SELECT (SELECT v FROM r WHERE k = 'a'), (SELECT v FROM r WHERE k = 'b'), (SELECT v FROM r WHERE k = 'c'),
       (SELECT v FROM r WHERE k = 'd'), (SELECT v FROM r WHERE k = 'e'), (SELECT v FROM r WHERE k = 'f')
