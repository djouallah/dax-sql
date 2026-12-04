SELECT age, sum(age) FROM pet GROUP BY age HAVING count(*) > 0
