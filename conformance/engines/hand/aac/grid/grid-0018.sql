-- no filter on v in the DAX: COUNTROWS keeps every group
SELECT Participant, sum(RegCapMW) AS v FROM dim_duid GROUP BY Participant
