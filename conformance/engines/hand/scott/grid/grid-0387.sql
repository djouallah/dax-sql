SELECT species, sum(age) AS v FROM pet GROUP BY species HAVING coalesce(sum(age), 0) > 0
