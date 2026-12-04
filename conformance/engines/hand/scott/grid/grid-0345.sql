SELECT species, sum(age) * 2, sum(age) + 1, coalesce(sum(age), 0) FROM pet GROUP BY species
