SELECT species, sum(age) FROM pet GROUP BY species HAVING sum(age) IS NOT NULL
