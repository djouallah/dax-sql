-- A blank TechnologyType compares as '' and so is <> "Battery Storage".
SELECT sum(RegCapMW) FROM dim_duid WHERE coalesce(TechnologyType, '') <> 'Battery Storage'
