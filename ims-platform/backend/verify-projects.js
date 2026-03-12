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

async function verifyProjects() {
    console.log('--- Testing Step 6: Project Management ---');
    try {
        console.log('1. Logging in as Admin...');
        const adminData = await login(ADMIN_EMAIL);
        if (!adminData.token) {
            console.log('❌ Admin Login Failed.'); return;
        }
        const token = adminData.token;
        const headers = { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` };

        console.log('\n2. Creating a test project...');
        const createProj = await fetch(`${API_BASE}/projects`, {
            method: 'POST', headers,
            body: JSON.stringify({ name: 'Progress Verification Project', status: 'in_progress' })
        });
        const projData = await createProj.json();
        const projectId = projData.project?._id;
        if (!projectId) {
            console.log('❌ Failed to create project:', projData); return;
        }
        console.log('✅ Project created:', projectId);

        console.log('\n3. Creating 2 tasks for the project...');
        const taskRes1 = await fetch(`${API_BASE}/tasks`, {
            method: 'POST', headers,
            body: JSON.stringify({ title: 'Task 1', projectId })
        });
        const task1 = await taskRes1.json();
        const taskId1 = task1.task?._id;

        const taskRes2 = await fetch(`${API_BASE}/tasks`, {
            method: 'POST', headers,
            body: JSON.stringify({ title: 'Task 2', projectId })
        });
        const task2 = await taskRes2.json();
        const taskId2 = task2.task?._id;

        if (!taskId1 || !taskId2) {
            console.log('❌ Failed to create tasks.'); return;
        }

        console.log('\n4. Fetching project to check initial progress (should be 0%)...');
        const projFetch1 = await fetch(`${API_BASE}/projects/${projectId}`, { headers });
        const p1 = await projFetch1.json();
        if (p1.project?.progress === 0) {
            console.log('✅ Initial progress is 0%');
        } else {
            console.log('❌ Initial progress is not 0:', p1.project?.progress);
        }

        console.log('\n5. Updating Task 1 to "done"...');
        await fetch(`${API_BASE}/tasks/${taskId1}`, {
            method: 'PUT', headers,
            body: JSON.stringify({ status: 'done' })
        });

        console.log('\n6. Fetching project to check updated progress (should be 50%)...');
        const projFetch2 = await fetch(`${API_BASE}/projects/${projectId}`, { headers });
        const p2 = await projFetch2.json();
        if (p2.project?.progress === 50) {
            console.log('✅ Progress successfully updated to 50%');
        } else {
            console.log('❌ Progress update failed. Current progress:', p2.project?.progress);
        }

        console.log('\n7. Updating Project details (CRUD Update)...');
        const projUpdate = await fetch(`${API_BASE}/projects/${projectId}`, {
            method: 'PUT', headers,
            body: JSON.stringify({ status: 'completed' })
        });
        if (projUpdate.ok) {
            console.log('✅ Project updated successfully.');
        } else {
            console.log('❌ Project update failed.');
        }

        console.log('\n8. Deleting Project (CRUD Delete)...');
        const projDelete = await fetch(`${API_BASE}/projects/${projectId}`, {
            method: 'DELETE', headers
        });
        if (projDelete.ok) {
            console.log('✅ Project deleted successfully.');
        } else {
            console.log('❌ Project delete failed.');
        }

        console.log('\n--- Step 6 Complete ---');
    } catch (err) {
        console.error('Test script crashed:', err.message);
    }
}

verifyProjects();
