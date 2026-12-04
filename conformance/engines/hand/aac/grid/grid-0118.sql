-- blank <> 'x' holds, so only ISBLANK(Participant) matters
SELECT DUID, sum(RegCapMW) AS v FROM dim_duid
WHERE coalesce(Participant, '') <> 'White Rock Solar Farm Pty Ltd' AND (Participant IS NULL OR Participant = '')
GROUP BY DUID
