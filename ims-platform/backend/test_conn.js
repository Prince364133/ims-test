'use strict';
const dns = require('dns').promises;
const mongoose = require('mongoose');

const uri = 'mongodb+srv://princegupta3641_db_user:cMMzYMnAX3KDLg56@cluster0.fizmeb6.mongodb.net/instaura_ims?appName=Cluster0';

async function resolveSrvUri(uri) {
    if (!uri || !uri.startsWith('mongodb+srv://')) return uri;

    try {
        console.log('Resolving SRV record manually for:', uri.split('@')[1] || uri);
        
        const protocolPart = uri.split('://')[1];
        const [credentialsPart, rest] = protocolPart.split('@');
        const [hostPart, queryPart] = rest.split('/?');
        const [clusterHostname] = hostPart.split('/');
        
        const srvName = `_mongodb._tcp.${clusterHostname}`;
        
        let srvRecords;
        try {
            srvRecords = await dns.resolveSrv(srvName);
        } catch (localErr) {
            console.warn(`Local SRV resolution failed for ${srvName}, trying Google DNS (8.8.8.8)...`);
            const resolver = new dns.Resolver();
            resolver.setServers(['8.8.8.8']);
            srvRecords = await resolver.resolveSrv(srvName);
        }

        if (!srvRecords || srvRecords.length === 0) {
            throw new Error(`Could not find any SRV records for ${clusterHostname}`);
        }

        const nodes = srvRecords.map(addr => `${addr.name}:${addr.port}`).join(',');
        
        let txtOptions = '';
        try {
            const txtRecords = await dns.resolveTxt(clusterHostname);
            if (txtRecords && txtRecords.length > 0) {
                txtOptions = txtRecords.flat().join('&');
            }
        } catch (txtErr) {
            // Ignore TXT errors
        }

        let finalQueryArr = (queryPart || '').split('&').filter(p => p);
        if (txtOptions) {
            finalQueryArr.push(...txtOptions.split('&'));
        }
        
        if (clusterHostname.endsWith('mongodb.net')) {
            if (!finalQueryArr.some(p => p.startsWith('ssl='))) finalQueryArr.push('ssl=true');
            if (!finalQueryArr.some(p => p.startsWith('authSource='))) finalQueryArr.push('authSource=admin');
            if (!finalQueryArr.some(p => p.startsWith('retryWrites='))) finalQueryArr.push('retryWrites=true');
        }

        const finalQuery = finalQueryArr.join('&');
        const finalUri = `mongodb://${credentialsPart}@${nodes}/${finalQuery ? '?' + finalQuery : ''}`;
        console.log('Resolved Standard URI:', finalUri.replace(/:[^@]*@/, ':****@'));
        return finalUri;
    } catch (err) {
        console.error('Manual SRV Resolution failed:', err.message);
        return uri;
    }
}

async function test() {
    const resolvedUri = await resolveSrvUri(uri);
    console.log('Attempting connection...');
    try {
        await mongoose.connect(resolvedUri, { serverSelectionTimeoutMS: 10000 });
        console.log('✅ Connection Successful!');
        process.exit(0);
    } catch (err) {
        console.error('❌ Connection Failed:', err.message);
        process.exit(1);
    }
}

test();
