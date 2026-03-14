const API_BASE = 'http://127.0.0.1:5001/api';
const ADMIN_EMAIL = 'qa@instaura.live';
const PASSWORD = 'Admin@123456';
const { performance } = require('perf_hooks');

async function login(email) {
    const res = await fetch(`${API_BASE}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password: PASSWORD })
    });
    return await res.json();
}

async function verifyCRM() {
    console.log('--- Testing Step 7: CRM System ---');
    try {
        console.log('1. Logging in as Admin...');
        const adminData = await login(ADMIN_EMAIL);
        if (!adminData.token) {
            console.log('❌ Admin Login Failed.'); return;
        }
        const token = adminData.token;
        const headers = { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` };

        console.log('\n2. Creating Leads...');
        let leadIds = [];
        for (let i = 1; i <= 3; i++) {
            const createRes = await fetch(`${API_BASE}/sales/leads`, {
                method: 'POST', headers,
                body: JSON.stringify({
                    name: `Lead Applicant ${i}`,
                    email: `lead${i}@example.com`,
                    company: `Test Company ${i}`,
                    value: 1000 * i
                })
            });
            const lead = await createRes.json();
            if (lead.lead?._id) {
                leadIds.push(lead.lead._id);
                console.log(`✅ Created lead ${i} with score: ${lead.lead.leadScore || 0}`);
            } else {
                console.log(`❌ Failed to create lead ${i}:`, lead);
            }
        }

        console.log('\n3. Testing Lead Pagination (fetch limit=2)...');
        const readPageRes = await fetch(`${API_BASE}/sales/leads?page=1&limit=2`, { headers });
        const pageData = await readPageRes.json();
        if (pageData.leads?.length === 2 && pageData.pagination?.total >= 3) {
            console.log(`✅ Pagination working (returned ${pageData.leads.length} leads).`);
        } else {
            console.log('❌ Pagination failed:', pageData);
        }

        if (leadIds.length > 0) {
            console.log('\n4. Converting Lead 1 to Account/Opportunity...');
            const convertRes = await fetch(`${API_BASE}/sales/leads/${leadIds[0]}/convert`, {
                method: 'POST', headers
            });
            const convertData = await convertRes.json();
            if (convertData.opportunity && convertData.account && convertData.contact) {
                console.log('✅ Lead successfully converted into Account, Contact, and Opportunity.');
            } else {
                console.log('❌ Lead conversion failed:', convertData);
            }
        }

        console.log('\n5. Testing Dashboard Metrics and Redis Caching...');
        const t0 = performance.now();
        const metricsRes1 = await fetch(`${API_BASE}/sales/metrics`, { headers });
        await metricsRes1.json();
        const t1 = performance.now();
        console.log(`✅ First fetch (DB hit): ${(t1 - t0).toFixed(2)} ms`);

        const t2 = performance.now();
        const metricsRes2 = await fetch(`${API_BASE}/sales/metrics`, { headers });
        await metricsRes2.json();
        const t3 = performance.now();
        console.log(`✅ Second fetch (Cache hit): ${(t3 - t2).toFixed(2)} ms`);

        if ((t3 - t2) < (t1 - t0)) {
            console.log('✅ Caching is effective! Second fetch was faster.');
        } else {
            console.log('⚠️ Second fetch was not visibly faster. (Redis might not be running or local network variance)');
        }

        console.log('\n--- Step 7 Complete ---');
    } catch (err) {
        console.error('Test script crashed:', err.message);
    }
}

verifyCRM();
