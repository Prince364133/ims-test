const http = require('http');
const mongoose = require('mongoose');
require('dotenv').config({ path: './.env' });
const User = require('./src/models/User');
const Company = require('./src/models/superadmin/Company');
const SuperAdmin = require('./src/models/superadmin/SuperAdmin');

const API_BASE = 'http://localhost:5000/api/auth';
const TEST_ACCOUNT = {
    name: 'Verify Admin',
    email: 'verify.auth@test.com',
    password: 'Password123!',
};

function request(method, path, body, headers = {}) {
    return new Promise((resolve, reject) => {
        const url = new URL(API_BASE + path);
        const options = {
            hostname: url.hostname,
            port: url.port,
            path: url.pathname + url.search,
            method,
            headers: {
                'Content-Type': 'application/json',
                ...headers
            }
        };

        const req = http.request(options, (res) => {
            let data = '';
            res.on('data', chunk => data += chunk);
            res.on('end', () => {
                let parsed;
                try { parsed = JSON.parse(data); } catch (e) { parsed = data; }
                resolve({ status: res.statusCode, data: parsed, headers: res.headers });
            });
        });

        req.on('error', reject);
        if (body) req.write(JSON.stringify(body));
        req.end();
    });
}

async function verifyAuth() {
    console.log('--- STARTING STEP 2 VERIFICATION (AUTH) ---');
    let passed = 0, failed = 0;
    const assertEq = (name, a, b) => {
        if (a === b) { console.log(`✅ ${name}`); passed++; }
        else { console.error(`❌ ${name}: Expected ${b}, got ${a}`); failed++; }
    };
    const assertObj = (name, obj, prop) => {
        if (obj && obj[prop]) { console.log(`✅ ${name}`); passed++; }
        else { console.error(`❌ ${name}: Property ${prop} missing in`, obj); failed++; }
    };

    try {
        await mongoose.connect(process.env.MONGO_URI);

        // Setup Test Company
        let company = await Company.findOne({ adminEmail: TEST_ACCOUNT.email });
        if (!company) {
            company = await Company.create({
                companyName: 'Auth Verify Corp',
                adminName: TEST_ACCOUNT.name,
                adminEmail: TEST_ACCOUNT.email,
                adminPasswordHash: '$2a$10$somethingmock', // Will be ignored
                databaseConfigured: true,
                isOnboardingComplete: true,
                slug: 'authverify',
                mongoUri: process.env.MONGO_URI
            });
        } else if (!company.mongoUri) {
            company.mongoUri = process.env.MONGO_URI;
            await company.save();
        }

        // Unset any existing user in tenant
        const { getTenantDb } = require('./src/config/db');
        const dbManager = require('./src/utils/dbManager');
        const tenantDb = await dbManager.getTenantConnection(company._id, company.mongoUri);
        const TenantUser = tenantDb.model('User');
        await TenantUser.deleteOne({ email: TEST_ACCOUNT.email });

        await mongoose.disconnect();

        // Testing headers
        const headers = { 'x-tenant-id': company._id.toString() };

        // [ ] requests without token
        const noTokenRes = await request('GET', '/me', null, headers);
        assertEq('Requests without token are rejected with 401', noTokenRes.status, 401);

        // [ ] register works
        const regRes = await request('POST', '/register', TEST_ACCOUNT, headers);
        if (regRes.status === 201 || (regRes.status === 400 && regRes.data.error?.includes('exists'))) {
            console.log(`✅ POST /register works (status ${regRes.status})`); passed++;
        } else {
            console.error(`❌ POST /register: ${regRes.status} - ${JSON.stringify(regRes.data)}`); failed++;
        }

        // [ ] invalid credentials
        const invRes = await request('POST', '/login', { email: TEST_ACCOUNT.email, password: 'wrongpassword' }, headers);
        assertEq('Invalid credentials return 401/400', invRes.status === 401 || invRes.status === 400, true);

        // [ ] login works and returns tokens
        const loginRes = await request('POST', '/login', { email: TEST_ACCOUNT.email, password: TEST_ACCOUNT.password }, headers);
        assertEq('Login successful (200)', loginRes.status, 200);
        assertObj('Login returns JWT access token', loginRes.data, 'token');
        let refreshToken = loginRes.data.refreshToken;
        if (refreshToken) {
            console.log('✅ POST /login returns refresh token'); passed++;
        } else {
            console.error('❌ POST /login returns refresh token: Missing'); failed++;
        }

        // [ ] login identifies tenant
        assertObj('Login identifies tenant company (company._id)', loginRes.data, 'company');

        // [ ] password stored as bcrypt hash
        await mongoose.connect(process.env.MONGO_URI);
        const dbManager2 = require('./src/utils/dbManager');
        const tenantDb2 = await dbManager2.getTenantConnection(company._id, company.mongoUri);
        const TenantUser2 = tenantDb2.model('User');
        const userRec = await TenantUser2.findOne({ email: TEST_ACCOUNT.email }).select('+password');
        if (userRec && userRec.password && userRec.password.startsWith('$2a$')) {
            console.log('✅ Password is stored as bcrypt hash'); passed++;
        } else {
            console.error('❌ Password hash check failed'); failed++;
        }
        await mongoose.disconnect();

        // [ ] refresh token
        // Use endpoint /refresh instead of /refresh-token
        let authHeaders = { ...headers };
        const refRes = await request('POST', '/refresh', { refreshToken }, authHeaders);
        if (refRes.status === 200 && refRes.data.token) {
            console.log('✅ POST /refresh generates new access token'); passed++;
        } else {
            console.error(`❌ POST /refresh failed: ${refRes.status} ${JSON.stringify(refRes.data)}`); failed++;
        }

        // [ ] logout
        if (loginRes.data.token) {
            const logoutHeaders = { ...headers, Authorization: `Bearer ${loginRes.data.token}` };
            const outRes = await request('POST', '/logout', { refreshToken }, logoutHeaders);
            if (outRes.status === 200) {
                console.log('✅ POST /logout works'); passed++;
            } else {
                console.error(`❌ POST /logout: ${outRes.status}`); failed++;
            }
        } else {
            console.error(`❌ POST /logout could not be tested due to missing token`); failed++;
        }

        // [ ] Expired JWT tokens (invalid token check)
        const badTokRes = await request('GET', '/me', null, { ...headers, Authorization: 'Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.invalid.token' });
        // NOTE: Our codebase returns 401 via err.name === 'JsonWebTokenError' in auth.js catch block OR passes on 500 if missing company
        assertEq('Invalid/Expired JWT rejected with 401', badTokRes.status, 401);

        console.log(`\nResults: ${passed} passed, ${failed} failed`);
        process.exit(failed > 0 ? 1 : 0);
    } catch (e) {
        console.error('Error during testing:', e);
        process.exit(1);
    }
}
verifyAuth();
