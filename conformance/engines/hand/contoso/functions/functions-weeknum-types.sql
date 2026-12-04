-- WEEKNUM(date, type): weeks start on the type's day (1, 17: Sunday; 2, 11: Monday; 12-16: Tuesday
-- to Saturday), week 1 is the one with January 1st; type 21 is the ISO week. No type is type 1.
WITH d AS (SELECT CAST(range AS DATE) AS dt FROM range(DATE '2021-12-25', DATE '2022-01-11', INTERVAL 1 DAY)
           UNION ALL SELECT CAST(range AS DATE) FROM range(DATE '2023-12-25', DATE '2024-01-11', INTERVAL 1 DAY)
           UNION ALL SELECT CAST(range AS DATE) FROM range(DATE '2026-12-25', DATE '2027-01-11', INTERVAL 1 DAY)),
-- start: the ISO weekday (1 Monday .. 7 Sunday) a week starts on
w AS (SELECT dt, start,
             (dayofyear(dt) - 1 + ((isodow(make_date(year(dt), 1, 1)) - start + 7) % 7)) // 7 + 1 AS wk
      FROM d, (VALUES (7), (1), (2), (3), (4), (5), (6)) s(start)),
p AS (PIVOT w ON start USING any_value(wk))
SELECT CAST(dt AS TIMESTAMP), "7", "7", "1", "1", "2", "3", "4", "5", "6", "7", weekofyear(dt)
FROM p ORDER BY dt
