SELECT species, count(*) FROM pet GROUP BY ROLLUP (species) ORDER BY GROUPING(species), species
