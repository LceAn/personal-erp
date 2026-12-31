export function reportHTML({metrics,groups,table},esc) {
  const max=groups?.items[0]?.[1] || 1;
  return `<div class="pc-metrics">${metrics.map(m=>
    `<div><small>${esc(m.label)}</small><strong>${esc(m.value)} <small>${esc(m.unit)}</small></strong></div>`).join('')}</div>
    ${groups?`<section class="pk-chart"><h3>${esc(groups.title)}</h3>
      ${groups.items.map(([label,n])=>`<div><span>${esc(label)}</span><progress max="${max}" value="${n}" aria-label="${esc(label)}"></progress><b>${n}</b></div>`).join('')||'<small>暂无数据</small>'}</section>`:''}
    ${table?`<section class="pk-table"><h3>${esc(table.title)} <span>${table.rows.length} / ${table.total}</span></h3>
      <div><table><thead><tr>${table.headers.map(c=>`<th>${esc(c)}</th>`).join('')}</tr></thead>
      <tbody>${table.rows.map(row=>`<tr>${row.map(v=>`<td>${esc(v)}</td>`).join('')}</tr>`).join('')}</tbody></table></div></section>`:''}`;
}
