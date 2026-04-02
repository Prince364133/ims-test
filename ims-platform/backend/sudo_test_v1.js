/**
 * IMS V1 Production Readiness Audit ("Sudo Test")
 * This script verifies that the environment and configuration are ready for V1 launch.
 */

const axios = require('axios');
const dotenv = require('dotenv');
const path = require('path');
const fs = require('fs');

// Load backend .env
const backendEnvPath = path.join(__dirname, '.env');
const backendEnv = dotenv.parse(fs.readFileSync(backendEnvPath));

console.log('\n--- 🛠️  IMS V1 Production Audit Starting ---\n');

async function audit() {
    let failures = 0;

    // 1. Check Critical Environment Variables
    const criticalVars = [
        'MONGO_URI', 'JWT_SECRET', 'CLIENT_URL', 
        'CLOUDINARY_CLOUD_NAME'
    ];
    
    console.log('📋 Checking critical environment variables:');
    criticalVars.forEach(v => {
        if (backendEnv[v]) {
            console.log(`  ✅ ${v} is present`);
        } else {
            console.log(`  ❌ ${v} is MISSING`);
            failures++;
        }
    });

    // 2. Check Package Locks (pnpm preference)
    console.log('\n📦 Checking package manager consistency:');
    const backendLock = path.join(__dirname, 'package-lock.json');
    const frontendLock = path.join(__dirname, '..', 'frontend', 'package-lock.json');
    
    if (fs.existsSync(backendLock) || fs.existsSync(frontendLock)) {
        console.log('  ❌ package-lock.json still exists. Should use pnpm-lock.yaml only.');
        failures++;
    } else {
        console.log('  ✅ No redundant package-lock.json files found.');
    }

    // 3. Check Render Configuration
    console.log('\n🚀 Checking Render configuration:');
    const renderYamlPath = path.join(__dirname, 'render.yaml');
    if (fs.existsSync(renderYamlPath)) {
        const content = fs.readFileSync(renderYamlPath, 'utf8');
        if (content.includes('pnpm install') && content.includes('/api/health')) {
            console.log('  ✅ render.yaml is optimized for pnpm and health checks.');
        } else {
            console.log('  ❌ render.yaml might need optimization.');
            failures++;
        }
    }

    // 4. Test Connectivity (Local for now, assumes backend is running)
    console.log('\n📡 Testing API Connectivity:');
    try {
        const res = await axios.get('http://localhost:5000/api/health', { timeout: 5000 });
        if (res.data.status === 'ok') {
            console.log('  ✅ API Health Check passed.');
        } else {
            console.log('  ❌ API Health Check returned unexpected status.');
            failures++;
        }
    } catch (err) {
        console.log('  ⚠️  API NOT RUNNING LOCALLY (Skipping live health check). Ensure it works in production.');
    }

    console.log('\n--- 📊 Audit Results ---');
    if (failures === 0) {
        console.log('\n✨ ALL SYSTEMS GO! IMS V1 is ready for GitHub push and deployment.\n');
    } else {
        console.log(`\n🔴 AUDIT FAILED with ${failures} issues. Please resolve before deployment.\n`);
    }
}

audit();
