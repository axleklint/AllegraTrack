const form = document.getElementById('job-form');
const save = document.getElementById('save');
const tbody = document.getElementById('jobs');
function message(id, text, error=false){const el=document.getElementById(id);el.textContent=text;el.classList.toggle('error',error);}
async function api(url, options){const response=await fetch(url,options);const data=await response.json();if(!response.ok)throw new Error(data.error || 'Request failed.');return data;}
function schedule(value){if(!value)return 'Not scheduled';const d=new Date(value);return Number.isNaN(d.getTime())?String(value):d.toLocaleString('en-PH',{dateStyle:'medium',timeStyle:'short'});}
function localSchedule(value) {
    if (!value) return '';
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return '';
    const pad = n => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
async function loadJobs() {
    try {
        const [jobs, items] = await Promise.all([api('/api/jobs', {cache: 'no-store'}), api('/api/items', {cache: 'no-store'})]);
        tbody.replaceChildren();
        for (const job of jobs) {
            const tr = document.createElement('tr');
            function cell(value) {
                const td = document.createElement('td');
                if (value instanceof HTMLElement) td.append(value);
                else td.textContent = value ?? '—';
                tr.append(td);
            }
            [job.job_id, job.customer_name, job.service_type, job.location].forEach(cell);
            const date = document.createElement('input');
            date.type = 'datetime-local';
            date.value = localSchedule(job.scheduled_at);
            date.setAttribute('aria-label', `Schedule for job ${job.job_id}`);
            cell(date);
            cell(Number(job.service_fee).toLocaleString('en-PH', {style:'currency', currency:'PHP'}));
            const status = document.createElement('select');
            status.setAttribute('aria-label', `Status for job ${job.job_id}`);
            for (const value of ['Pending', 'Ongoing', 'Done']) status.add(new Option(value, value));
            if (job.status && !['Pending','Ongoing','Done'].includes(job.status)) status.add(new Option(job.status, job.status));
            status.value = job.status || 'Pending';
            cell(status);
            const button = document.createElement('button');
            button.type = 'button';
            button.className = 'btn btn-primary';
            button.textContent = 'Save changes';
            button.addEventListener('click', async () => {
                button.disabled = date.disabled = status.disabled = true;
                try {
                    await api(`/api/jobs/${job.job_id}`, {
                        method: 'PUT',
                        headers: {'Content-Type': 'application/json'},
                        body: JSON.stringify({scheduled_at: date.value || null, status: status.value})
                    });
                    await loadJobs();
                    message('save-message', `Job #${job.job_id} updated successfully.`);
                } catch (error) {
                    message('load-message', error.message, true);
                } finally {
                    button.disabled = date.disabled = status.disabled = false;
                }
            });
            cell(button);
            if (job.used_item) {
                cell(job.used_item);
            } else if (job.service_type === 'Installation') {
                const controls = document.createElement('div');
                controls.className = 'stock-controls';
                const item = document.createElement('select');
                item.add(new Option('Choose item', ''));
                item.setAttribute('aria-label', 'Inventory item');
                for (const i of items) {
                    const option = new Option(`${i.name} (${i.stock_qty} available)`, i.item_id);
                    option.disabled = Number(i.stock_qty) <= 0;
                    item.add(option);
                }
                const qty = document.createElement('input');
                qty.type = 'number'; qty.min = '1'; qty.step = '1'; qty.value = '1';
                qty.setAttribute('aria-label', 'Quantity used');
                const use = document.createElement('button');
                use.type = 'button'; use.className = 'btn btn-primary'; use.textContent = 'Use stock';
                use.addEventListener('click', async () => {
                    if (!item.value || !Number.isInteger(Number(qty.value)) || Number(qty.value) < 1) {
                        return message('load-message', 'Choose an item and a positive whole quantity.', true);
                    }
                    if (!confirm('Deduct these units from inventory? This can only be recorded once per job.')) return;
                    use.disabled = item.disabled = qty.disabled = true;
                    try {
                        await api(`/api/jobs/${job.job_id}/use-stock`, {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({item_id:Number(item.value), quantity:Number(qty.value)})});
                        await loadJobs();
                        message('save-message', `Inventory updated for job #${job.job_id}.`);
                    } catch (error) {
                        message('load-message', error.message, true);
                    } finally { use.disabled = item.disabled = qty.disabled = false; }
                });
                controls.append(item, qty, use); cell(controls);
            } else { cell('Not applicable'); }
            tbody.append(tr);
        }
        message('load-message', jobs.length ? '' : 'No service jobs yet.');
    } catch (error) {
        message('load-message', error.message, true);
    }
}
form.addEventListener('submit',async e=>{e.preventDefault();const f=new FormData(form);save.disabled=true;message('save-message','Saving...');try{const job=await api('/api/jobs',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({customer_name:f.get('customer_name').trim(),service_type:f.get('service_type'),location:f.get('location').trim(),scheduled_at:f.get('scheduled_at')||null,service_fee:Number(f.get('service_fee')),is_pre_order:f.has('is_pre_order')})});form.reset();message('save-message',`Job #${job.job_id} saved successfully.`);await loadJobs();}catch(error){message('save-message',error.message,true);}finally{save.disabled=false;}});
document.getElementById('refresh').addEventListener('click',loadJobs);loadJobs();
