-- ORDER BY Participant: blank first
SELECT Participant, count(*) AS v FROM dim_duid GROUP BY Participant ORDER BY Participant NULLS FIRST
