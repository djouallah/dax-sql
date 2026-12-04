SELECT age, sum(age) FROM pet GROUP BY age HAVING coalesce(sum(age), 0) > 0
