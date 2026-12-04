-- two columns of one table: only the pairs that exist
SELECT Participant, TechnologyType, sum(StorageMWh) AS v FROM dim_duid GROUP BY Participant, TechnologyType
