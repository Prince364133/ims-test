'use strict';
const axios = require('axios');

const API_URL = 'http://127.0.0.1:5001/api';

async function verifyErrors() {
    console.log('--- VERIFYING PROFESSIONAL ERROR MESSAGES ---');

    try {
        // 1. Unregistered Email
        console.log('\n[Test 1] Unregistered Email:');
        try {
            await axios.post(`${API_URL}/auth/login`, {
                email: 'nonexistent@example.com',
                password: 'Password123'
            });
        } catch (err) {
            console.log('Response status:', err.response?.status);
            console.log('Response data:', JSON.stringify(err.response?.data, null, 2));
        }

        // 2. Wrong Password
        console.log('\n[Test 2] Incorrect Password (SuperAdmin):');
        try {
            await axios.post(`${API_URL}/auth/login`, {
                email: 'superadmin@ims.com',
                password: 'WrongPassword'
            });
        } catch (err) {
            console.log('Response status:', err.response?.status);
            console.log('Response data:', JSON.stringify(err.response?.data, null, 2));
        }

        // 3. No Token
        console.log('\n[Test 3] Protected Route without Token:');
        try {
            await axios.get(`${API_URL}/tasks`);
        } catch (err) {
            console.log('Response status:', err.response?.status);
            console.log('Response data:', JSON.stringify(err.response?.data, null, 2));
        }

    } catch (err) {
        console.error('Test execution failed:', err.message);
    }
}

verifyErrors();
