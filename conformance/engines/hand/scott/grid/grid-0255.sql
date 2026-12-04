SELECT species, CAST(count(*) AS DOUBLE) / NULLIF(sum(age), 0) FROM pet GROUP BY species
