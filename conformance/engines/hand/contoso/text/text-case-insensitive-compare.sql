-- DAX compares text without regard to case (=, TREATAS, LOOKUPVALUE, ==, <).
SELECT (SELECT count(*) FROM Product WHERE lower(Color) = lower('RED')),
       (SELECT count(*) FROM Product WHERE lower(Color) IN (lower('black'), lower('BLUE'))),
       (SELECT count(*) FROM Product WHERE lower(Color) = lower('bLaCk')),
       (SELECT CASE WHEN count(DISTINCT Name) = 1 THEN min(Name) END FROM Product WHERE lower(Color) = lower('blue')),
       (SELECT count(*) FROM Product WHERE lower(Color) = lower('red')),
       lower('apple') < lower('BANANA')
