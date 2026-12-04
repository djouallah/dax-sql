SELECT species, sum(age) FROM pet GROUP BY ROLLUP (species) ORDER BY species IS NULL, species
