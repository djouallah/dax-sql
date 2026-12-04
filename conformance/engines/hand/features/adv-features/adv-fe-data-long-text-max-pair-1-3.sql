-- the stored text is at most 32 764 characters (longer values are cut there); text compares ignoring case
SELECT length(MAX(left("Long Text", 32764) COLLATE en)) AS len FROM "Edge" WHERE "Id" IN (1,3)
