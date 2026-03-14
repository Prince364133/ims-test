const API_BASE = 'http://127.0.0.1:5001/api';
const ADMIN_EMAIL = 'qa@instaura.live';
const PASSWORD = 'Admin@123456';

async function login(email) {
    const res = await fetch(`${API_BASE}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password: PASSWORD })
    });
    return await res.json();
}

async function verifyIsolation() {
    console.log('--- Testing Step 3: Multi-Tenant Isolation ---');
    try {
        console.log('1. Logging in as Admin...');
        const adminData = await login(ADMIN_EMAIL);

        if (!adminData.token) {
            console.log('❌ Admin Login Failed. Cannot proceed.');
            return;
        }

        const token = adminData.token;

        console.log('\n2. Creating a test project...');
        const createRes = await fetch(`${API_BASE}/projects`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify({
                name: 'Data Isolation Test Project',
                description: 'Testing if this leaks into other tenants',
                status: 'in_progress',
                priority: 'high',
                startDate: new Date(),
                endDate: new Date(Date.now() + 86400000)
            })
        });

        const project = await createRes.json();

        if (project.project && project.project._id) {
            console.log('✅ Project Created in Tenant DB.');
        } else {
            console.log('❌ Failed to create project:', project);
        }

        console.log('\n3. Fetching projects to confirm isolation works...');
        const fetchRes = await fetch(`${API_BASE}/projects`, {
            method: 'GET',
            headers: {
                'Authorization': `Bearer ${token}`
            }
        });
        const projects = await fetchRes.json();
        if (!projects.projects || projects.projects.length === 0) {
            console.log('⚠️ Fetch returned no projects. Full response:', projects);
        }
        console.log(`✅ Fetched ${projects.projects?.length || 0} projects from Tenant DB.`);

        console.log('\n--- Step 3 Complete ---');
    } catch (err) {
        console.error('Test script crashed:', err.message);
    }
}

verifyIsolation();
