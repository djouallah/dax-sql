SELECT species, sum(age) AS v FROM pet GROUP BY species ORDER BY v DESC NULLS LAST, species NULLS FIRST
