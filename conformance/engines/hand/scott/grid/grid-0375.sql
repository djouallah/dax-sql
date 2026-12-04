SELECT age, count(*) AS v FROM pet GROUP BY age ORDER BY v DESC, age NULLS FIRST
