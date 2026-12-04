SELECT Target, sum(Target) FROM CityTarget WHERE coalesce(City, '') <> 'Rome' GROUP BY Target
