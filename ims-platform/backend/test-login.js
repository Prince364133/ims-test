
const axios = require('axios');

async function testLogin() {
    try {
        console.log('Testing login for snapshiksha@gmail.com...');
        const response = await axios.post('https://crazy-garlics-hear.loca.lt/api/auth/login', {
            email: 'snapshiksha@gmail.com',
            password: '364133'
        }, {
            headers: {
                'Bypass-Tunnel-Reminder': 'true'
            }
        });
        console.log('Login Success:', response.data);
    } catch (error) {
        console.error('Login Failed!');
        if (error.response) {
            console.error('Status:', error.response.status);
            console.error('Data:', JSON.stringify(error.response.data, null, 2));
        } else if (error.request) {
            console.error('No response received! The request was made but no response was returned.');
            console.error('Request info:', error.config.url);
        } else {
            console.error('Error Message:', error.message);
        }
    }
}

testLogin();
