-- FORMAT labels by month of 2023: mmm-yy and "Q<q> yyyy" of the first date, its week of the year
-- (weeks start Sunday, January 1 in week 1), and the day of the year of the last date.
WITH m AS (SELECT "Year Month" AS ym, min("Date") AS a, max("Date") AS e FROM "Date" WHERE Year = 2023 GROUP BY ALL)
SELECT ym, strftime(a, '%b-%y'), 'Q' || quarter(a) || ' ' || year(a),
       ((dayofyear(a) - 1 + dayofweek(make_date(year(a), 1, 1))) // 7 + 1)::VARCHAR,
       dayofyear(e)::VARCHAR
FROM m ORDER BY ym
