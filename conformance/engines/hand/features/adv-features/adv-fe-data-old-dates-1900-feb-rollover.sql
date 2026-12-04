-- DATE rolls days past the month's end over into the next months
SELECT (DATE '1900-02-01' + (30 - 1))::TIMESTAMP AS feb30, (DATE '1900-01-01' + (60 - 1))::TIMESTAMP AS jan60
