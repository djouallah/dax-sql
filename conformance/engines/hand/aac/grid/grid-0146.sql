-- a blank compares as '': not equal to 'Solar' / 'NSW1'
SELECT Renewable, count(*) AS v FROM dim_duid
WHERE coalesce(FuelSourceDescriptor, '') <> 'Solar' OR coalesce(Region, '') <> 'NSW1' GROUP BY Renewable
