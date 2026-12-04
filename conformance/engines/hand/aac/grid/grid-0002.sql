-- per Participant (blank included): COUNTROWS keeps every group
SELECT Participant, count(*) AS v FROM dim_duid GROUP BY Participant
