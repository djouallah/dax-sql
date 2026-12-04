-- Power BI's text comparison: case-insensitive, accent-sensitive, ß = ss, æ = ae, composed = decomposed;
-- order: hyphens ignored (a hyphenated text after its twin), symbols before digits before letters, then accents
WITH p(k, x, y) AS (VALUES ('a', 'é', 'e'), ('b', 'ß', 'ss'), ('c', 'a', 'B'), ('d', 'Z', 'a'), ('e', 'é', 'f'), ('f', 'æ', 'ae'),
    ('g', 'Å', 'å'), ('h', 'ı', 'I'), ('i', 'a-b', 'ab'), ('j', '10', '9'), ('k', '', ' '), ('l', 'é', 'é')),
s AS (SELECT k, 1 AS side, x AS t FROM p UNION ALL SELECT k, 2, y FROM p),
keyed AS (
  SELECT k, side,
    [list_reduce(list_transform(regexp_extract_all(replace(t, '-', ''), '.'), lambda ch: CASE
      WHEN regexp_matches(ch, '^[0-9]$') THEN chr(2) || ch
      WHEN lower(ch) <> upper(ch) OR ch = 'ß' THEN regexp_replace(
        replace(replace(translate(strip_accents(lower(nfc_normalize(ch))), 'øł', 'ol'), 'ß', 'ss'), 'æ', 'ae'), '(.)', chr(3) || '\1', 'g')
      ELSE chr(1) || ch END), lambda a, b: a || b, ''),
     replace(replace(lower(nfc_normalize(replace(t, '-', ''))), 'ß', 'ss'), 'æ', 'ae'),
     CASE WHEN contains(t, '-') THEN '1' ELSE '0' END] AS sort_key,
    replace(replace(lower(nfc_normalize(t)), 'ß', 'ss'), 'æ', 'ae') AS eq_key
  FROM s),
c AS (
  SELECT a.k, a.eq_key = b.eq_key AS eq, a.sort_key < b.sort_key AS lt
  FROM keyed a JOIN keyed b ON a.k = b.k AND a.side = 1 AND b.side = 2)
SELECT (SELECT eq FROM c WHERE k = 'a'), (SELECT eq FROM c WHERE k = 'b'), (SELECT lt FROM c WHERE k = 'c'), (SELECT lt FROM c WHERE k = 'd'),
       (SELECT lt FROM c WHERE k = 'e'), (SELECT eq FROM c WHERE k = 'f'), (SELECT eq FROM c WHERE k = 'g'), (SELECT eq FROM c WHERE k = 'h'),
       (SELECT lt FROM c WHERE k = 'i'), (SELECT lt FROM c WHERE k = 'j'), (SELECT lt FROM c WHERE k = 'k'), (SELECT eq FROM c WHERE k = 'l')
