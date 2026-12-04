SELECT sum(RegCapMW) AS v FROM dim_duid WHERE StationName IS NULL OR StationName = ''
