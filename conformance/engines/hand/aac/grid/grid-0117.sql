SELECT DUID, sum(RegCapMW) AS v FROM dim_duid WHERE Participant IS NULL OR Participant = '' GROUP BY DUID
