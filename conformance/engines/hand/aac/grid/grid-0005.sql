-- ISBLANK(Owner): rows whose Owner is blank
SELECT Participant, sum(RegCapMW) AS v FROM dim_duid WHERE Owner IS NULL OR Owner = '' GROUP BY Participant
