SELECT age, sum(age) FROM pet GROUP BY age HAVING sum(age) IS NOT NULL
