-- stores of GA and TN, ranked among those by their tax rate (DESC, ties share a rank)
WITH k AS (SELECT s_store_name AS name, MAX(s_tax_percentage) AS v FROM store WHERE s_state IN ('GA', 'TN') GROUP BY ALL)
SELECT name, (SELECT count(*) FROM k k2 WHERE COALESCE(k2.v, 0) > COALESCE(k.v, 0)) + 1 AS r
FROM k
ORDER BY r, name
