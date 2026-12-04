-- No CUSTOMDATA on the connection: blank, and LEN of blank is blank.
SELECT true, length(CAST(NULL AS VARCHAR))
