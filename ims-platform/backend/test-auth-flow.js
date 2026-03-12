const axios = require('axios');
const mongoose = require('mongoose');

const API_URL = 'http://localhost:5000/api';

async function runTests() {
    console.log('--- Starting Auth Flow Tests ---');
    const timestamp = Date.now();
    const companyName = `Test Company ${timestamp}`;
    const adminEmail = `admin${timestamp}@test.com`;
    const adminPassword = 'Password123!';

    let setupToken = '';
    let onboardingToken = '';
    let loginToken = '';

    try {
        // 1. Register Tenant (Signup)
        console.log('\n[1] Registering Tenant...');
        const regRes = await axios.post(`${API_URL}/setup/register-tenant`, {
            companyName,
            adminName: 'Test Admin',
            adminEmail,
            adminPassword
        });
        console.log('Success:', regRes.data.success);
        setupToken = regRes.data.setupToken;
        console.log('Setup Token obtained:', !!setupToken);

        // 2. Configure Tenant
        console.log('\n[2] Configuring Tenant Database...');
        const connectionString = `mongodb+srv://princegupta3641_db_user:cMMzYMnAX3KDLg56@cluster0.fizmeb6.mongodb.net/tenant_test_${timestamp}?retryWrites=true&w=majority&appName=Cluster0`;
        
        const confRes = await axios.post(`${API_URL}/setup/configure-tenant`, {
            setupToken,
            connectionString
        });
        console.log('Success:', confRes.data.success);
        onboardingToken = confRes.data.onboardingToken;
        console.log('Onboarding Token obtained:', !!onboardingToken);

        // 3. Complete Workspace Setup
        console.log('\n[3] Completing Workspace Setup...');
        const wsRes = await axios.put(`${API_URL}/auth/complete-workspace-setup`, {
            companyType: 'saas',
            teamSize: '2-10',
            enabledApps: ['projects', 'crm'],
            enabledModules: []
        }, {
            headers: { 'x-onboarding-token': onboardingToken }
        });
        console.log('Success:', wsRes.data.success);

        // 4. Login
        console.log('\n[4] Testing Login...');
        const loginRes = await axios.post(`${API_URL}/auth/login`, {
            email: adminEmail,
            password: adminPassword
        });
        console.log('Login Token obtained:', !!loginRes.data.token);
        console.log('User logged in:', loginRes.data.user.email);
        console.log('Company:', loginRes.data.company.slug);
        loginToken = loginRes.data.token;

        // 5. Get Me (Verify Token)
        console.log('\n[5] Testing /me with Token...');
        const meRes = await axios.get(`${API_URL}/auth/me`, {
            headers: { Authorization: `Bearer ${loginToken}` }
        });
        console.log('Get Me Success:', !!meRes.data.user);
        
        console.log('\n--- ALL TESTS PASSED ---');

        // Cleanup: Drop the test database
        const conn = await mongoose.createConnection(connectionString).asPromise();
        await conn.dropDatabase();
        await conn.close();
        console.log('Test database dropped.');

    } catch (err) {
        console.error('\n!!! TEST FAILED !!!');
        if (err.response) {
            console.error('Status:', err.response.status);
            console.error('Data:', err.response.data);
        } else {
            console.error(err.message);
        }
    }
}

runTests();
