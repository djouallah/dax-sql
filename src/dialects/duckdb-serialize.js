function csv(text, sep) {
  return `CASE WHEN contains(${text}, ${sep}) OR regexp_matches(${text}, '["\\r\\n]') THEN '"' || replace(${text}, '"', '""') || '"' ELSE coalesce(${text}, '') END`;
}
export function serializeSQL(dialect, name, args, nodes) {
  if (name === 'dax_json_line') return `('[' || concat_ws(', ', ${args.map(v => `coalesce(cast(to_json(${v}) AS VARCHAR), 'null')`).join(', ')}) || ']')`;
  if (name === 'dax_csv_line') return `concat_ws(${args[0]}, ${args.slice(1).map((v,i) => csv(dialect.text(v,nodes[i+1].t), args[0])).join(', ')})`;
  if (name === 'dax_pack_line') return `cast(to_json(${args[0]}) AS VARCHAR)`;
  if (name !== 'dax_csv_table' && name !== 'dax_json_table') return;
  const [lines,,limit,top,sep,withHeaders] = args, headers = JSON.parse(nodes[1].v);
  // Parse as JSON first: a VARCHAR-to-LIST cast would leave escapes and quotes in the data.
  const rows = `cast(cast(('[' || coalesce(${lines}, '') || ']') AS JSON) AS VARCHAR[])`;
  const count = `greatest(0,cast(${limit} AS BIGINT))`;
  let data = `list_slice(dax_lines,1,${count})`;
  if (nodes[3].t !== 'blank' && nodes[3].v !== null) {
    // TOPN's selected rows are exposed in priority-queue (worst-at-root) order, not
    // ORDER BY order. Insert the ranked stream into a binary heap. To read a slot
    // without materializing another N rows, trace the last insertion through that
    // subtree, then ask what its parent held just before that insertion.
    const scale = `(1::BIGINT << cast(floor(log2(st.at // st.slot)) AS INTEGER))`;
    const parent = `{'slot': st.slot // 2, 'at': least(st.at, (st.slot+1)*${scale}-1)-1}`;
    const rank = `(list_reduce([{'slot': 0::BIGINT,'at': 0::BIGINT} FOR d IN range(cast(floor(log2(i)) AS BIGINT))],lambda st, unused: ${parent},{'slot':i,'at':len(dax_lines)})).at`;
    data = `CASE WHEN len(dax_lines)=${top} THEN [dax_lines[${rank}] FOR i IN range(1,least(${count},len(dax_lines))+1)] ELSE ${data} END`;
  }
  if (name === 'dax_csv_table') {
    const header = `concat_ws(${sep},${headers.map(h => csv(dialect.str(h),sep)).join(',')})`;
    return `[concat_ws(chr(10), CASE WHEN ${withHeaders} THEN ${header} END,array_to_string(${data},chr(10))) FOR dax_lines IN [${rows}]][1]`;
  }
  const head = dialect.str(`{\n\t"header": [${headers.map(h => JSON.stringify(h)).join(', ')}],\n\t"rowCount": `);
  return `[(${head} || len(dax_lines) || ',\n\t"data": [\n' || coalesce('\t\t' || array_to_string(${data}, ',\n\t\t') || '\n','') || '\t]\n}') FOR dax_lines IN [${rows}]][1]`;
}
