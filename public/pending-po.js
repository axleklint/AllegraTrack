const tbody = document.getElementById('orders');
const message = document.getElementById('message');
const refresh = document.getElementById('refresh');
let busy = false;
function notify(text, error = false) { message.textContent = text; message.className = error ? 'error' : ''; }
function dateText(value) { return value ? String(value).slice(0,10) : '—'; }
async function loadOrders() {
  const response = await fetch('/api/purchase-orders', {cache:'no-store'});
  if (!response.ok) throw new Error('Could not load purchase orders.');
  const orders = (await response.json()).filter(o => o.status === 'Ordered');
  document.getElementById('count').textContent = `${orders.length} pending order(s)`;
  tbody.replaceChildren();
  if (!orders.length) { const cell = tbody.insertRow().insertCell(); cell.colSpan = 7; cell.textContent = 'No pending purchase orders.'; }
  for (const order of orders) {
    const row = tbody.insertRow();
    row.insertCell().textContent = order.po_number;
    const info = row.insertCell(); const name = document.createElement('strong'); name.textContent = order.supplier_name; const item = document.createElement('small'); item.textContent = order.item_name; info.append(name,item);
    row.insertCell().textContent = order.quantity;
    row.insertCell().textContent = dateText(order.order_date);
    row.insertCell().textContent = dateText(order.expected_delivery);
    const status = document.createElement('span'); status.className='pending-status'; status.textContent='Ordered'; row.insertCell().append(status);
    const button = document.createElement('button'); button.className='btn btn-primary'; button.textContent='Mark as Received'; button.addEventListener('click', () => receiveOrder(order)); row.insertCell().append(button);
  }
}
async function receiveOrder(order) {
  if (busy || !confirm(`Mark ${order.po_number} as Received? This will add ${order.quantity} unit(s) to inventory.`)) return;
  busy = true; refresh.disabled = true; tbody.querySelectorAll('button').forEach(b => b.disabled=true);
  try {
    const response = await fetch(`/api/purchase-orders/${order.po_id}/receive`, {method:'POST'});
    const result = await response.json(); if (!response.ok) throw new Error(result.error || 'Could not receive order.');
    notify(`${order.po_number} received. Inventory updated.`);
    try { await loadOrders(); } catch { notify('Order received. Click Refresh to update the list.', true); }
  } catch(error) { notify(error.message, true); } finally { busy=false; refresh.disabled=false; tbody.querySelectorAll('button').forEach(b => b.disabled=false); }
}
async function reload() { if(busy) return; busy=true; refresh.disabled=true; try { await loadOrders(); } catch(error) { notify(error.message,true); } finally { busy=false; refresh.disabled=false; } }
refresh.addEventListener('click',reload); reload();
