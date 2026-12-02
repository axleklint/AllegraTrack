const tbody = document.getElementById('items');
const search = document.getElementById('search');
const refresh = document.getElementById('refresh');
const message = document.getElementById('message');
let items = [];
const needsReorder = item => Number(item.stock_qty) < Number(item.reorder_level);
function render() {
  tbody.replaceChildren();
  const query = search.value.trim().toLowerCase();
  const filtered = items.filter(item => `${item.name} ${item.type || ''}`.toLowerCase().includes(query));
  for (const item of filtered) {
    const row = document.createElement('tr');
    for (const value of [item.name, item.type || '—', item.stock_qty, item.reorder_level]) {
      const cell = document.createElement('td');
      cell.textContent = value ?? '—';
      row.append(cell);
    }
    const cell = document.createElement('td');
    const status = document.createElement('span');
    status.className = 'stock-status ' + (needsReorder(item) ? 'reorder' : 'in-stock');
    status.textContent = needsReorder(item) ? 'Reorder' : 'In Stock';
    cell.append(status); row.append(cell); tbody.append(row);
  }
  if (!filtered.length) {
    const row = tbody.insertRow(); const cell = row.insertCell();
    cell.colSpan = 5; cell.textContent = 'No items found.';
  }
}
async function loadInventory() {
  refresh.disabled = true;
  message.textContent = 'Loading inventory...';
  try {
    const response = await fetch('/api/items', { cache: 'no-store' });
    if (!response.ok) throw new Error('Unable to load inventory');
    const data = await response.json();
    if (!Array.isArray(data)) throw new Error('Unexpected response');
    items = data;
    document.getElementById('types').textContent = items.length;
    document.getElementById('units').textContent = items.reduce((sum, item) => sum + Number(item.stock_qty), 0);
    document.getElementById('low').textContent = items.filter(needsReorder).length;
    render(); message.textContent = '';
  } catch (error) {
    message.textContent = 'Could not refresh inventory. Make sure the server is running and try again.';
    console.error(error);
  } finally { refresh.disabled = false; }
}
search.addEventListener('input', render);
refresh.addEventListener('click', loadInventory);
loadInventory();
