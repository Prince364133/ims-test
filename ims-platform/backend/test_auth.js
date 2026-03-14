const axios = require('axios');

async function runTests() {
    try {
        console.log('Testing /api/health...');
        const healthR = await axios.get('http://localhost:5000/api/health');
        console.log('Health:', healthR.data);

        const email = `qatest_${Date.now()}@instaura.live`;
        const companyName = `QA Systems ${Date.now()}`;
        const password = 'Password@123';

        console.log(`\nTesting Registration (creating tenant)...`);
        const reg1 = await axios.post('http://localhost:5000/api/setup/register-tenant', {
            companyName,
            adminName: 'QA Admin',
            adminEmail: email,
            adminPassword: password
        });
        console.log('Register Tenant:', reg1.data);
        const setupToken = reg1.data.setupToken;

        console.log(`\nTesting Configuration...`);
        const conf1 = await axios.post('http://localhost:5000/api/setup/configure-tenant', {
            setupToken,
            username: 'princegupta3641_db_user',
            password: 'cMMzYMnAX3KDLg56',
            clusterUrl: 'cluster0.fizmeb6.mongodb.net/testdb_qa_system'
        });
        console.log('Configure Tenant:', conf1.data);
        const onboardingToken = conf1.data.onboardingToken;

        console.log(`\nTesting Workspace Setup Complete...`);
        const completeSetup = await axios.put('http://localhost:5000/api/auth/complete-workspace-setup', {
            companyType: 'general',
            teamSize: '2-10',
            enabledApps: ['system', 'collaboration', 'documents'],
            enabledModules: []
        }, {
            headers: { 'x-onboarding-token': onboardingToken }
        });
        console.log('Setup Complete:', completeSetup.data);

        console.log(`\nTesting Login...`);
        const login = await axios.post('http://localhost:5000/api/auth/login', {
            email,
            password
        });
        console.log('Login:', Object.keys(login.data));
        const token = login.data.token;
        const refreshToken = login.data.refreshToken;

        console.log(`\nTesting Employee Registration...`);
        const empReg = await axios.post('http://localhost:5000/api/auth/register', {
            name: 'Employee One',
            email: `emp_${Date.now()}@instaura.live`,
            password: 'Password@123',
            role: 'employee'
        }, { headers: { Authorization: `Bearer ${token}` } });
        console.log('Employee Registered:', Object.keys(empReg.data));

        console.log(`\nTesting invalid credentials...`);
        try {
            await axios.post('http://localhost:5000/api/auth/login', {
                email,
                password: 'wrongpassword'
            });
        } catch (e) {
            console.log('Invalid login returned status:', e.response?.status);
        }

        console.log(`\nTesting Refresh Token...`);
        const refresh = await axios.post('http://localhost:5000/api/auth/refresh', {
            refreshToken
        });
        console.log('Refresh Token:', Object.keys(refresh.data));

        console.log(`\nTesting Logout...`);
        const logout = await axios.post('http://localhost:5000/api/auth/logout', {}, {
            headers: { Authorization: `Bearer ${token}` }
        });
        console.log('Logout:', logout.data);

        console.log('\nAll auth tests finished.');
    } catch (err) {
        console.error('Test Error:', err.response ? err.response.data : err.message);
    }
}

runTests();
