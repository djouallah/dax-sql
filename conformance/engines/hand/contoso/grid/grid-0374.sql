SELECT Target, sum(Target) FROM CityTarget WHERE coalesce(City, '') <> 'Paris' OR coalesce(City, '') <> 'Rome' GROUP BY Target
