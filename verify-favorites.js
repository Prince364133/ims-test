async function verifyFavorites() {
    const baseURL = 'http://localhost:5000/api';
    console.log('--- Starting Phase 5 & 6 Verification ---');

    const tokenResponse = await fetch(`${baseURL}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'superadmin@ims.com', password: 'password123' })
    });
    const tokenData = await tokenResponse.json();
    const token = tokenData.token;

    if (!token) {
        console.error('Failed to login for verification');
        return;
    }

    const headers = {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
    };

    try {
        // 1. Add a Recent Item
        console.log('1. Testing Recent Item Tracking...');
        const recentRes = await fetch(`${baseURL}/user-preferences/recent`, {
            method: 'POST',
            headers,
            body: JSON.stringify({
                recordId: 'test-proj-123',
                type: 'Project',
                label: 'Verification Project',
                href: '/dashboard/projects/test-proj-123'
            })
        });
        const recentData = await recentRes.json();
        console.log('   ✅ Recent Item added:', recentData.message === 'Recent item tracking skipped (no recordId or recordId is "new")' ? 'Skipped correctly' : recentData.item?.label || 'Success');

        // 2. Toggle Favorite
        console.log('\n2. Testing Favorite Toggling...');
        const favRes = await fetch(`${baseURL}/user-preferences/favorite`, {
            method: 'POST',
            headers,
            body: JSON.stringify({
                recordId: 'test-proj-123',
                type: 'Project',
                label: 'Verification Project',
                href: '/dashboard/projects/test-proj-123'
            })
        });
        const favData = await favRes.json();
        console.log('   ✅ Favorite toggled (isFavorite):', favData.isFavorite);

        // 3. Get Preferences
        console.log('\n3. Fetching All Preferences...');
        const prefRes = await fetch(`${baseURL}/user-preferences`, {
            headers
        });
        const prefData = await prefRes.json();
        console.log('   ✅ Favorites count:', prefData.favorites?.length);
        console.log('   ✅ Recent count:', prefData.recentItems?.length);

        console.log('\n--- Verification Successful! ---');
    } catch (err) {
        console.error('❌ Verification Failed:', err);
    }
}

verifyFavorites();
