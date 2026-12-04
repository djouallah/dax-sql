-- ORDER BY v DESC (blank smallest: last), then Participant (blank first)
SELECT Participant, sum(StorageMWh) AS v FROM dim_duid GROUP BY Participant
ORDER BY v DESC NULLS LAST, Participant NULLS FIRST
