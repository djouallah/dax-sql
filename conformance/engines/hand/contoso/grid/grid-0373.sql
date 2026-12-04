SELECT Target, sum(Target) FROM CityTarget WHERE coalesce(City, '') <> 'Rome' AND City = 'Rome' GROUP BY Target
