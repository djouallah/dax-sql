SELECT age, sum(age) FROM pet GROUP BY ROLLUP (age) ORDER BY age IS NULL, age
