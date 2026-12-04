-- DAX <> with a blank: blank is '' (so blank <> 'x' is true)
SELECT Participant, sum(StorageMWh) AS v FROM dim_duid
WHERE coalesce(State, '') <> 'New South Wales' OR coalesce(StationName, '') <> 'Torrens Island Power Station B'
GROUP BY Participant
