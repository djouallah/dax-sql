SELECT age, CAST(count(*) AS DOUBLE) / NULLIF(count(*), 0) FROM pet GROUP BY age
