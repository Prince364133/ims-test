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

async function verifyTasks() {
    console.log('--- Testing Step 5: Task Management ---');
    try {
        console.log('1. Logging in as Admin...');
        const adminData = await login(ADMIN_EMAIL);
        if (!adminData.token) {
            console.log('❌ Admin Login Failed.'); return;
        }
        const token = adminData.token;
        const headers = { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` };

        console.log('\n2. Creating a test project for tasks...');
        const createProj = await fetch(`${API_BASE}/projects`, {
            method: 'POST', headers,
            body: JSON.stringify({ name: 'Task Testing Project', status: 'in_progress' })
        });
        const projData = await createProj.json();
        const projectId = projData.project?._id;
        if (!projectId) {
            console.log('❌ Failed to create project:', projData); return;
        }

        console.log('\n3. Creating 3 tasks (CRUD Create)...');
        let taskIds = [];
        for (let i = 1; i <= 3; i++) {
            const createRes = await fetch(`${API_BASE}/tasks`, {
                method: 'POST', headers,
                body: JSON.stringify({
                    title: `Test Task ${i}`,
                    description: `Description ${i}`,
                    projectId: projectId,
                    priority: i === 1 ? 'high' : 'medium'
                })
            });
            const task = await createRes.json();
            if (task.task?._id) {
                taskIds.push(task.task._id);
                console.log(`✅ Created task ${i}`);
            } else {
                console.log(`❌ Failed to create task ${i}:`, task);
            }
        }

        console.log('\n4. Testing Pagination (CRUD Read)...');
        const readPageRes = await fetch(`${API_BASE}/tasks?projectId=${projectId}&page=1&limit=2`, { headers });
        const pageData = await readPageRes.json();
        if (pageData.tasks?.length === 2 && pageData.total >= 3) {
            console.log(`✅ Pagination working (returned ${pageData.tasks.length} tasks, total ${pageData.total})`);
        } else {
            console.log('❌ Pagination failed:', pageData);
        }

        if (taskIds.length > 0) {
            console.log('\n5. Updating a task (CRUD Update)...');
            const updateRes = await fetch(`${API_BASE}/tasks/${taskIds[0]}`, {
                method: 'PUT', headers,
                body: JSON.stringify({ status: 'done', priority: 'critical' })
            });
            const updateData = await updateRes.json();
            if (updateData.task?.status === 'done' && updateData.task?.priority === 'critical') {
                console.log('✅ Task successfully updated.');
            } else {
                console.log('❌ Task update failed:', updateData);
            }

            console.log('\n6. Deleting a task (CRUD Delete)...');
            const deleteRes = await fetch(`${API_BASE}/tasks/${taskIds[1]}`, {
                method: 'DELETE', headers
            });
            if (deleteRes.ok) {
                console.log('✅ Task successfully deleted.');
            } else {
                const err = await deleteRes.text();
                console.log('❌ Task delete failed:', err);
            }
        }

        console.log('\n--- Step 5 Complete ---');
    } catch (err) {
        console.error('Test script crashed:', err.message);
    }
}

verifyTasks();
