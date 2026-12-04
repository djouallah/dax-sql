-- DB: rate rounded to 3 places, first and last periods prorated by months; DDB with a factor;
-- VDB down to salvage (with or without the switch); fractional periods prorate whole ones.
WITH RECURSIVE dbr AS (SELECT round(1 - pow(100000 / 1000000, 1 / 6), 3) AS r),
     db(p, dep, tot) AS (
       SELECT 1, 1000000 * r * 7 / 12, 1000000 * r * 7 / 12 FROM dbr
       UNION ALL
       SELECT p + 1, CASE WHEN p + 1 = 7 THEN (1000000 - tot) * r * (12 - 7) / 12 ELSE (1000000 - tot) * r END,
              tot + CASE WHEN p + 1 = 7 THEN (1000000 - tot) * r * (12 - 7) / 12 ELSE (1000000 - tot) * r END
       FROM db, dbr WHERE p < 7),
     ddb(p, dep, book) AS (
       SELECT 1, least(2400 * 1.5 / 10, 2400 - 300), 2400 - least(2400 * 1.5 / 10, 2400 - 300)
       UNION ALL
       SELECT p + 1, least(book * 1.5 / 10, book - 300), book - least(book * 1.5 / 10, book - 300) FROM ddb WHERE p < 10),
     v(p, dep, book) AS (
       SELECT 1, least(2400 * 2 / 10, 2400 - 300), 2400 - least(2400 * 2 / 10, 2400 - 300)
       UNION ALL
       SELECT p + 1, greatest(least(book * 2 / 10, book - 300), 0), book - greatest(least(book * 2 / 10, book - 300), 0) FROM v WHERE p < 10),
     vs(p, dep, book) AS (
       SELECT 1, greatest(least(2400 * 2 / 10, 2400 - 300), (2400 - 300) / 10), 2400 - greatest(least(2400 * 2 / 10, 2400 - 300), (2400 - 300) / 10)
       UNION ALL
       SELECT p + 1, greatest(least(book * 2 / 10, book - 300), (book - 300) / (10 - p)), book - greatest(least(book * 2 / 10, book - 300), (book - 300) / (10 - p)) FROM vs WHERE p < 10)
SELECT (SELECT dep FROM db WHERE p = 1), (SELECT dep FROM db WHERE p = 7), (SELECT dep FROM ddb WHERE p = 2),
       (SELECT sum(dep) FROM v WHERE p BETWEEN 7 AND 10), (SELECT sum(dep) FROM vs WHERE p BETWEEN 7 AND 10),
       (SELECT 0.5 * sum(dep) FILTER (p = 1) + 0.5 * sum(dep) FILTER (p = 2) FROM vs),
       -1
