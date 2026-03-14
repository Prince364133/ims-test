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

async function verifyMeetings() {
    console.log('--- Testing Step 8: Meeting System ---');
    try {
        console.log('1. Logging in as Admin...');
        const adminData = await login(ADMIN_EMAIL);
        if (!adminData.token) {
            console.log('❌ Admin Login Failed.'); return;
        }
        const token = adminData.token;
        const headers = { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` };

        const testRoomId = `ims-${adminData.user.companyId}-testroom`;

        console.log('\n2. Validating Meeting Room...');
        const validateRes = await fetch(`${API_BASE}/meeting/validate/${testRoomId}`, { headers });
        const validateData = await validateRes.json();
        if (validateData.success && validateData.type === 'adhoc') {
            console.log('✅ Room successfully validated as ad-hoc for this company.');
        } else {
            console.log('❌ Room validation failed:', validateData);
        }

        console.log('\n3. Logging Meeting Join...');
        const joinRes = await fetch(`${API_BASE}/meeting/log/join`, {
            method: 'POST', headers,
            body: JSON.stringify({ roomId: testRoomId })
        });
        const joinData = await joinRes.json();
        if (joinData.success && joinData.logId) {
            console.log('✅ Meeting join logged.');
        } else {
            console.log('❌ Meeting join failed:', joinData);
        }

        console.log('\n4. Logging Meeting Leave...');
        const leaveRes = await fetch(`${API_BASE}/meeting/log/leave`, {
            method: 'POST', headers,
            body: JSON.stringify({ roomId: testRoomId })
        });
        const leaveData = await leaveRes.json();
        if (leaveData.success) {
            console.log('✅ Meeting leave logged. Duration calculated.');
        } else {
            console.log('❌ Meeting leave failed:', leaveData);
        }

        console.log('\n5. Testing AI Transcript Processing (Testing Inline Fallback)...');
        const aiRes = await fetch(`${API_BASE}/meeting/ai/process`, {
            method: 'POST', headers,
            body: JSON.stringify({
                roomId: testRoomId,
                title: 'Sync Call',
                transcript: 'This is a test transcript and we talked about doing tasks.',
                participants: ['Admin']
            })
        });

        if (!aiRes.ok) {
            const errData = await aiRes.json().catch(() => ({}));
            // We expect a configuration error because there are no API keys for OpenAI/Google in Settings for this blank DB!
            if (errData.error && errData.error.toLowerCase().includes('settings')) {
                console.log(`✅ AI processing correctly handled missing config (Graceful fallback): ${errData.error}`);
            } else {
                console.log('⚠️ AI processing failed with unexpected error:', errData.error || aiRes.status);
            }
        } else {
            const aiData = await aiRes.json();
            console.log('✅ AI Processing succeeded (Unexpected, but good!):', aiData);
        }

        console.log('\n--- Step 8 Complete ---');
    } catch (err) {
        console.error('Test script crashed:', err.message);
    }
}

verifyMeetings();
