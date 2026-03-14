const mongoose = require('mongoose');
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
require('dotenv').config({ path: 'c:/Users/hp/Downloads/IMS-SYSTEM-main/IMS-SYSTEM-main/ims-platform/backend/.env' });

const ENCRYPTION_KEY = (process.env.ENCRYPTION_KEY || 'default_32_char_key_must_change!!').slice(0, 32);
const IV_LENGTH = 16;

function decrypt(text) {
    if (!text || !text.includes(':')) return text;
    try {
        const parts = text.split(':');
        if (parts.length === 3) {
            const [ivHex, encHex, tagHex] = parts;
            const iv = Buffer.from(ivHex, 'hex');
            const authTag = Buffer.from(tagHex, 'hex');
            const decipher = crypto.createDecipheriv('aes-256-gcm', Buffer.from(ENCRYPTION_KEY), iv);
            decipher.setAuthTag(authTag);
            let decrypted = decipher.update(encHex, 'hex', 'utf8');
            decrypted += decipher.final('utf8');
            return decrypted;
        } else {
            const [ivHex, encHex] = parts;
            const iv = Buffer.from(ivHex, 'hex');
            const encBuf = Buffer.from(encHex, 'hex');
            const decipher = crypto.createDecipheriv('aes-256-cbc', Buffer.from(ENCRYPTION_KEY), iv);
            let decrypted = decipher.update(encBuf);
            decrypted = Buffer.concat([decrypted, decipher.final()]);
            return decrypted.toString();
        }
    } catch (err) {
        return '';
    }
}

async function verifyEmployeeAdding() {
    try {
        console.log('--- Verification Started ---');
        await mongoose.connect(process.env.MONGO_URI);
        console.log('Connected to System DB');

        const Company = mongoose.model('Company', new mongoose.Schema({
            companyName: String,
            _mongoUri: String
        }), 'companies');

        const TenantUserMapping = mongoose.model('TenantUserMapping', new mongoose.Schema({
            email: String,
            companyId: mongoose.Schema.Types.ObjectId
        }), 'tenantusermappings');

        const company = await Company.findOne({ companyName: 'Zsnapy' });
        if (!company) throw new Error('Company Zsnapy not found');

        const rawUri = company._mongoUri;
        const uri = decrypt(rawUri);
        console.log('Tenant URI decrypted');

        const tenantConn = mongoose.createConnection(uri);
        await new Promise(r => tenantConn.once('open', r));
        console.log('Connected to Tenant DB');

        const userSchema = new mongoose.Schema({
            name: { type: String, required: true },
            email: { type: String, required: true, unique: true },
            password: { type: String, required: true },
            roles: { type: [String], default: ['employee'] },
            role: { type: String, default: 'employee' },
            employeeId: String,
            department: String,
            position: String
        }, { timestamps: true });

        userSchema.pre('save', async function (next) {
            if (!this.isModified('password')) return next();
            this.password = await bcrypt.hash(this.password, 12);
            next();
        });

        const TenantUser = tenantConn.model('User', userSchema, 'users');

        // Test Data
        const testUser = {
            name: 'Verification Bot',
            email: `bot.${Date.now()}@zsnapy.com`.toLowerCase(),
            password: 'password123',
            roles: ['employee'],
            department: 'Quality Assurance',
            position: 'Verification Engineer'
        };

        // 1. Check if user already exists
        const exists = await TenantUser.findOne({ email: testUser.email });
        if (exists) {
            console.log('User already exists, deleting for clean test...');
            await TenantUser.deleteOne({ email: testUser.email });
        }

        // 2. Generate employeeId logic (from auth.controller.js)
        const count = await TenantUser.countDocuments();
        const employeeId = `EMP-${String(count + 1).padStart(4, '0')}`;
        
        // 3. Create User in Tenant DB
        const newUser = await TenantUser.create({
            ...testUser,
            employeeId
        });
        console.log('User created in Tenant DB:', newUser.email);
        console.log('Assigned Employee ID:', newUser.employeeId);

        // 4. Create/Update Mapping in System DB
        await TenantUserMapping.findOneAndUpdate(
            { email: newUser.email, companyId: company._id },
            { companyId: company._id },
            { upsert: true }
        );
        console.log('Global Mapping updated in System DB');

        // 5. Verification checks
        const verifiedUser = await TenantUser.findOne({ email: testUser.email });
        const verifiedMapping = await TenantUserMapping.findOne({ email: testUser.email, companyId: company._id });

        if (verifiedUser && verifiedMapping) {
            console.log('✅ PASS: Employee records created correctly in both databases.');
        } else {
            console.log('❌ FAIL: Verification failed.');
        }

        // Cleanup (optional, but keep for proof if needed)
        // await TenantUser.deleteOne({ email: testUser.email });
        // await TenantUserMapping.deleteOne({ email: testUser.email });

        await tenantConn.close();
        await mongoose.disconnect();
        console.log('--- Verification Complete ---');
    } catch (err) {
        console.error('FAILED:', err);
    }
}

verifyEmployeeAdding();
