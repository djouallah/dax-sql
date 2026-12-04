-- [Storage MWh] twice; the group stays for its COUNTROWS even when the sum is blank
SELECT Participant, sum(StorageMWh) AS a, sum(StorageMWh) AS b FROM dim_duid GROUP BY Participant
