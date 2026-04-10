'use strict';

const SalesService = require('../services/sales.service');
const {
    calculateRFM,
    forecastPipeline,
    scoreLead,
    calculateWinProbability,
    calculateCustomerRiskIndex,
    calculateRepProductivity
} = require('../services/crm/CrmCalculationService');
const { cacheGet, cacheSet } = require('../middleware/cache');
const AIAutomationService = require('../services/ai-automation.service');
const SalesRuleEngine = require('../services/sales-rule-engine.service');
const { logAction } = require('../middleware/audit');
const PDFDocument = require('pdfkit');
const fs = require('fs');
const path = require('path');
const { generateQuotationPDF } = require('../utils/pdf.utils');

// -------------------------------------------------------------
// DASHBOARD & METRICS
// -------------------------------------------------------------
exports.getDashboardMetrics = async (req, res, next) => {
    try {
        const { tenantDb, user, company } = req;
        const cacheKey = `tenant:${company._id}:dashboard_metrics_v2`; // Bump version due to schema change
        const cached = await cacheGet(cacheKey);
        if (cached) return res.json(cached);

        const Settings = tenantDb.model('Settings');
        const Lead = tenantDb.model('Lead');
        const Opportunity = tenantDb.model('Opportunity');
        const Account = tenantDb.model('Account');
        const SalesActivity = tenantDb.model('SalesActivity');

        const settings = await Settings.findOne();

        console.log('[SalesController] Starting aligned Metrics calculation...');
        const currentMonth = new Date().toISOString().substring(0, 7);

        const [
            weightedForecast,
            funnel,
            dashboardCharts,
            salesCycle,
            repProductivity,
            churnAccounts,
            stagnantOpps,
            totalLeads,
            activeOpps,
            totalAccounts,
            wonRevenueAggr,
            recentActivities
        ] = await Promise.all([
            SalesService.calculateWeightedForecast(tenantDb, currentMonth).catch(e => { console.error('WeightedForecast failed:', e.message); return null; }),
            SalesService.calculateFunnelConversion(tenantDb).catch(e => { console.error('Funnel failed:', e.message); return null; }),
            SalesService.calculateDashboardCharts(tenantDb).catch(e => { console.error('DashboardCharts failed:', e.message); return null; }),
            SalesService.calculateSalesCycleLength(tenantDb).catch(e => { console.error('SalesCycle failed:', e.message); return null; }),
            SalesService.calculateRepProductivity(tenantDb, user._id, settings).catch(e => { console.error('RepProductivity failed:', e.message); return null; }),
            SalesService.detectChurnStagnation(tenantDb).catch(e => { console.error('ChurnAccounts failed:', e.message); return null; }),
            SalesService.detectStagnantOpportunities(tenantDb, 14).catch(e => { console.error('StagnantOpps failed:', e.message); return null; }),
            Lead.countDocuments().catch(() => 0),
            Opportunity.countDocuments({ stage: { $nin: ['ClosedWon', 'ClosedLost'] } }).catch(() => 0),
            Account.countDocuments().catch(() => 0),
            Opportunity.aggregate([{ $match: { stage: 'ClosedWon' } }, { $group: { _id: null, total: { $sum: '$value' } } }]).catch(() => []),
            SalesActivity.find().sort({ createdAt: -1 }).limit(5).lean().catch(() => [])
        ]);

        const wonRevenue = wonRevenueAggr.length ? wonRevenueAggr[0].total : 0;

        // Guard against potential model registration errors or query failures
        let recommendations = [];
        try {
            const SalesTask = req.tenantDb.model('SalesTask');
            recommendations = await SalesTask.find({
                assignedTo: user._id,
                status: 'pending'
            })
                .populate('relatedLead', 'name company')
                .populate('relatedDeal', 'title value')
                .sort({ dueDate: 1 })
                .limit(5)
                .lean();
        } catch (taskErr) {
            console.error('[SalesController] SalesTask query failed:', taskErr.message);
        }

        // Prepare anomalies from stagnant deals
        const anomalies = (stagnantOpps || []).slice(0, 3).map(id => ({
            message: `Deal #${id.toString().slice(-4)} has been stagnant for over 14 days.`,
            type: 'stagnant',
            severity: 'medium'
        }));

        // Restructure response to match frontend interface EXACTLY
        const result = {
            metrics: {
                totalLeads: totalLeads || 0,
                activeOpportunities: activeOpps || 0,
                totalAccounts: totalAccounts || 0,
                openPipelineValue: weightedForecast?.expectedRevenue || 0,
                weightedPipelineValue: weightedForecast?.weightedRevenue || 0,
                wonRevenue: wonRevenue || 0
            },
            forecast: {
                currentMonth: weightedForecast
            },
            charts: dashboardCharts || { trendData: [], pipelineByStage: [], revenueByRep: [] },
            funnel: funnel || { leadConversionRate: 0, proposalConversionRate: 0, dealWinRate: 0 },
            recentActivities: recentActivities || [],
            anomalies: anomalies,
            recommendations: recommendations || [],
            repStats: {
                productivity: repProductivity,
                salesCycle: salesCycle,
                churnAccounts: (churnAccounts || []).length
            }
        };

        console.log('[SalesController] Aligned Metrics calculation complete.');
        await cacheSet(cacheKey, result, 300); // 5 min cache
        res.json(result);
    } catch (err) {
        console.error('[SalesController Error]', err);
        next(err);
    }
};

exports.getForecasting = async (req, res, next) => {
    try {
        const { tenantDb, company } = req;
        const cacheKey = `tenant:${company._id}:forecasting`;
        const cached = await cacheGet(cacheKey);
        if (cached) return res.json(cached);

        const Opportunity = tenantDb.model('Opportunity');
        const moment = require('moment');

        // Quarterly pipeline
        const startOfQ = moment().startOf('quarter').toDate();
        const endOfQ = moment().endOf('quarter').toDate();

        const quarterlyOpps = await Opportunity.find({
            expectedCloseDate: { $gte: startOfQ, $lte: endOfQ },
            stage: { $nin: ['ClosedWon', 'ClosedLost'] }
        }).select('value probability').lean();

        const quarterly = forecastPipeline(quarterlyOpps);

        // Yearly pipeline
        const startOfY = moment().startOf('year').toDate();
        const endOfY = moment().endOf('year').toDate();

        const yearlyOpps = await Opportunity.find({
            expectedCloseDate: { $gte: startOfY, $lte: endOfY },
            stage: { $nin: ['ClosedWon', 'ClosedLost'] }
        }).select('value probability').lean();

        const yearly = forecastPipeline(yearlyOpps);

        // Deep Historical Data for AI Context
        const historicalWon = await Opportunity.aggregate([
            { $match: { stage: 'ClosedWon' } },
            { $group: { _id: null, count: { $sum: 1 }, value: { $sum: '$value' } } }
        ]);
        const historicalLost = await Opportunity.aggregate([
            { $match: { stage: 'ClosedLost' } },
            { $group: { _id: null, count: { $sum: 1 }, value: { $sum: '$value' } } }
        ]);

        const wonCount = historicalWon.length ? historicalWon[0].count : 0;
        const lostCount = historicalLost.length ? historicalLost[0].count : 0;
        const totalHistoricalDeals = wonCount + lostCount;
        const historicalWinRate = totalHistoricalDeals > 0 ? (wonCount / totalHistoricalDeals) * 100 : 0;

        const contextData = {
            quarterlyExpected: quarterly.expected,
            yearlyExpected: yearly.expected,
            historicalWinRate: `${historicalWinRate.toFixed(2)}%`,
            totalFinishedDeals: totalHistoricalDeals,
            totalWonValue: historicalWon.length ? historicalWon[0].value : 0,
            activeQuarterlyDeals: quarterlyOpps.length,
            activeYearlyDeals: yearlyOpps.length,
        };

        const Settings = tenantDb.model('Settings');
        const settings = await Settings.findOne() || {};

        let aiForecast = null;
        if (settings.aiProvider && settings.aiProvider !== 'none') {
            const AIAutomationService = require('../services/ai-automation.service');
            aiForecast = await AIAutomationService.generateAdvancedForecast(contextData, settings);
        }

        const result = {
            quarterly,
            yearly,
            metrics: {
                historicalWinRate: historicalWinRate.toFixed(1),
                totalClosed: totalHistoricalDeals,
                wonValue: historicalWon.length ? historicalWon[0].value : 0
            },
            aiForecast // Can be null if AI isn't configured
        };
        await cacheSet(cacheKey, result, 600); // 10 min cache
        res.json(result);
    } catch (err) { next(err); }
};

exports.getProductivity = async (req, res, next) => {
    try {
        const { tenantDb, user, company } = req;
        const cacheKey = `tenant:${company._id}:productivity`;
        const cached = await cacheGet(cacheKey);
        if (cached) return res.json(cached);

        const User = tenantDb.model('User');
        const allReps = await User.find({ role: { $in: ['admin', 'sales', 'manager'] } });

        const leaderboard = [];
        for (const rep of allReps) {
            const Opportunity = tenantDb.model('Opportunity');
            const SalesActivity = tenantDb.model('SalesActivity');

            const [dealsClosed, revenue, activities] = await Promise.all([
                Opportunity.countDocuments({ owner: rep._id, stage: 'ClosedWon' }),
                Opportunity.aggregate([
                    { $match: { owner: rep._id, stage: 'ClosedWon' } },
                    { $group: { _id: null, total: { $sum: '$value' } } }
                ]),
                SalesActivity.countDocuments({ owner: rep._id })
            ]);

            const revValue = revenue.length ? revenue[0].total : 0;
            const score = calculateRepProductivity(dealsClosed, revValue, activities);

            leaderboard.push({
                id: rep._id,
                name: rep.name,
                email: rep.email,
                score,
                dealsClosed
            });
        }

        leaderboard.sort((a, b) => b.score - a.score);

        const suggestedRepId = await SalesService.suggestRepForLead(tenantDb);
        let suggestedRep = null;
        if (suggestedRepId) {
            const r = await User.findById(suggestedRepId);
            if (r) suggestedRep = { id: r._id, name: r.name };
        }

        const result = {
            myScore: leaderboard.find(l => l.id.toString() === user._id.toString())?.score || 0,
            leaderboard,
            suggestedRepForNextLead: suggestedRep
        };
        await cacheSet(cacheKey, result, 300);
        res.json(result);
    } catch (err) { next(err); }
};

exports.getRecommendations = async (req, res, next) => {
    try {
        const SalesTask = req.tenantDb.model('SalesTask');
        const tasks = await SalesTask.find({
            assignedTo: req.user._id,
            status: 'pending',
            description: { $regex: /automat|rule|system|risk/i }
        })
            .populate('relatedLead', 'name company')
            .populate('relatedDeal', 'title value')
            .sort({ dueDate: 1 })
            .limit(5)
            .lean();

        res.json({ recommendations: tasks });
    } catch (err) { next(err); }
};

// -------------------------------------------------------------
// LEADS
// -------------------------------------------------------------
exports.getLeads = async (req, res, next) => {
    try {
        const { tenantDb } = req;
        if (!tenantDb) {
            console.error('[Sales Controller] getLeads failed: req.tenantDb is missing. Path:', req.path);
            return res.status(500).json({ error: 'Tenant database context not initialized.' });
        }

        const page = parseInt(req.query.page, 10) || 1;
        const limit = parseInt(req.query.limit, 10) || 100;
        const skip = (page - 1) * limit;

        const Lead = tenantDb.model('Lead');
        console.log(`[Sales Controller] Fetching leads for tenant... (Page: ${page}, Limit: ${limit})`);
        
        const leads = await Lead.find()
            .populate('assignedSalesRep', 'name email')
            .sort({ leadScore: -1 })
            .skip(skip)
            .limit(limit)
            .lean();

        const total = await Lead.countDocuments();
        console.log(`[Sales Controller] Successfully fetched ${leads.length} leads.`);
        res.json({ leads, pagination: { total, page, limit, pages: Math.ceil(total / limit) } });
    } catch (err) { 
        console.error('[Sales Controller] getLeads CRITICAL error:', err.message, err.stack);
        next(err); 
    }
};

exports.createLead = async (req, res, next) => {
    try {
        const Lead = req.tenantDb.model('Lead');
        const lead = await Lead.create(req.body);
        await logAction(req.user._id, 'CREATE_LEAD', 'lead', lead._id, { name: lead.name }, req);

        // Automatic Activity Log
        await req.tenantDb.model('SalesActivity').create({
            type: 'note',
            relatedLead: lead._id,
            notes: `New lead created: ${lead.name} from ${lead.company}`,
            owner: req.user._id
        });

        // Trigger rescoring
        const Settings = req.tenantDb.model('Settings');
        const settings = await Settings.findOne();
        lead.leadScore = scoreLead(lead, settings?.salesConfig?.leadScoring);
        await lead.save();

        // Rule Engine Triggers
        await SalesRuleEngine.onLeadCreated(req.tenantDb, lead._id);

        // Trigger n8n webhook
        const { triggerN8nWebhook } = require('../routes/webhook.routes');
        await triggerN8nWebhook('new-lead', {
            leadId: lead._id,
            name: lead.name,
            company: lead.company,
            assignedSalesRep: lead.assignedSalesRep
        });

        res.status(201).json({ lead });
    } catch (err) { next(err); }
};

// -------------------------------------------------------------
// CONTRACTS & AI ANALYSIS
// -------------------------------------------------------------
exports.analyzeContract = async (req, res, next) => {
    try {
        const { text } = req.body;
        if (!text) return res.status(400).json({ error: 'Contract text is required' });

        const prompt = `
            Act as an advocate lawyer of the Supreme Court with 15 years of experience in contract analysis and creation for large corporations.
            Analyze the following client contract text and extract key information into a structured JSON format.
            Be extremely thorough in identifying any hidden constraints or potential issues for my company.
            The JSON MUST strictly have the following keys (no extra text):
            - "title": A concise title for the contract.
            - "parties": Array of strings representing the involved parties.
            - "value": The total monetary value mentioned, as a string or number.
            - "dates": Object with "effectiveDate" and "expirationDate".
            - "keyObligations": Array of 3-5 strings detailing main obligations.
            - "risks": Array of strings detailing potential issues, hidden terms, and constraints.

            Contract Text:
            """${text.substring(0, 10000)}"""
        `;

        // If no API key, use mock data
        if (!process.env.OPENAPI_KEY && !process.env.OPENAI_API_KEY) {
            return res.json({
                analysis: {
                    title: "Mocked Service Agreement",
                    parties: ["Platform Corp", "Client LLC"],
                    value: "$50,000",
                    dates: { effectiveDate: "2024-01-01", expirationDate: "2025-01-01" },
                    keyObligations: ["Provide software access", "Provide 99.9% uptime"],
                    risks: ["Automatic renewal clause hidden in section 4", "High penalty for early termination", "Ambiguous liability limitation"]
                }
            });
        }

        const { Configuration, OpenAIApi } = require("openai");
        const configuration = new Configuration({ apiKey: process.env.OPENAI_API_KEY || process.env.OPENAPI_KEY });
        const openai = new OpenAIApi(configuration);

        const response = await openai.createChatCompletion({
            model: "gpt-3.5-turbo",
            messages: [{ role: "user", content: prompt }],
            temperature: 0.2
        });

        let resultText = response.data.choices[0].message.content;
        // Basic JSON extraction if wrapped in markdown
        if (resultText.startsWith('```json')) {
            resultText = resultText.replace(/```json/g, '').replace(/```/g, '');
        }

        const analysis = JSON.parse(resultText);
        res.json({ analysis });

    } catch (err) { next(err); }
};

exports.proposeContractUpdates = async (req, res, next) => {
    try {
        const { text, updates } = req.body;
        if (!text || !updates) return res.status(400).json({ error: 'Contract text and proposed updates context are required' });

        const prompt = `
            Act as an advocate lawyer of the Supreme Court with 15 years of experience in contract creation for large corporations.
            The user wants you to propose amendments to the following client contract based on their desired updates.
            
            Desired Updates / Instructions:
            """${updates}"""

            Original Contract Text:
            """${text.substring(0, 10000)}"""
            
            Return ONLY a valid JSON object strictly with the following keys:
            - "proposedChanges": Detailed explanation of what was changed and why it protects the company.
            - "updatedContractText": The full, legally sound revised contract text incorporating the updates.
        `;

        if (!process.env.OPENAPI_KEY && !process.env.OPENAI_API_KEY) {
            return res.json({
                proposal: {
                    proposedChanges: "Mocked changes: Added standard limitation of liability and severability clauses to protect the company.",
                    updatedContractText: "[MOCKED REVISED CONTRACT]\n\n" + text + "\n\n[ADDED] Limitation of Liability: In no event shall the company be liable for indirect damages."
                }
            });
        }

        const { Configuration, OpenAIApi } = require("openai");
        const configuration = new Configuration({ apiKey: process.env.OPENAI_API_KEY || process.env.OPENAPI_KEY });
        const openai = new OpenAIApi(configuration);

        const response = await openai.createChatCompletion({
            model: "gpt-3.5-turbo",
            messages: [{ role: "user", content: prompt }],
            temperature: 0.3
        });

        let resultText = response.data.choices[0].message.content;
        if (resultText.startsWith('```json')) resultText = resultText.replace(/```json/g, '').replace(/```/g, '');

        const proposal = JSON.parse(resultText);
        res.json({ proposal });
    } catch (err) { next(err); }
};

exports.createContractWithAI = async (req, res, next) => {
    try {
        const { instructions, clientId } = req.body;
        if (!instructions) return res.status(400).json({ error: 'Instructions are required' });

        // Retrieve real IMS Context
        let clientContext = '';
        let clientObj = null;
        if (clientId) {
            const Lead = req.tenantDb.model('Lead');
            const Account = req.tenantDb.model('Account');
            const Contact = req.tenantDb.model('Contact');
            
            clientObj = await Lead.findById(clientId) || await Account.findById(clientId) || await Contact.findById(clientId);
            
            if (clientObj) {
                clientContext = `
                CRITICAL INSTRUCTION: You MUST incorporate the following explicit client details naturally into the generated contract. Do not use generic placeholders for these fields:
                Client Representative Name: ${clientObj.name || clientObj.leadName || ''}
                Client Company: ${clientObj.company || ''}
                Client Email: ${clientObj.email || ''}
                Client Phone: ${clientObj.phone || ''}
                `;
            }
        }

        const companyContext = `
        CRITICAL INSTRUCTION: You MUST incorporate the following details representing OUR COMPANY into the contract. We are the provider:
        Company Name: ${req.company?.companyName || 'IMS Master Entity'}
        Company Contact Email: ${req.company?.adminEmail || ''}
        Company Website: ${req.company?.website || ''}
        `;

        const prompt = `
            Act as an advocate lawyer of the Supreme Court with 15 years of experience in contract drafting.
            The user wants you to draft a new, formal, legally-sound contract from scratch based on their instructions.

            ${companyContext}
            
            ${clientContext}

            User's Custom Requirements:
            """${instructions}"""
            
            Return ONLY a valid JSON object strictly with the following keys. Do not include markdown formatting:
            - "contractTitle": A professional title for the document.
            - "contractText": The full, generated legal agreement spanning multiple paragraphs. Ensure you use the provided Company and Client data instead of brackets like [Client Name].
        `;

        // If no API key, use mock data
        if (!process.env.OPENAPI_KEY && !process.env.OPENAI_API_KEY) {
            return res.json({
                contract: {
                    contractTitle: "Custom Legal Agreement",
                    contractText: `THIS AGREEMENT is made effective as of today.\n\nBETWEEN:\n${req.company?.companyName || 'Our Company'} AND ${clientObj?.name || 'The Client'}\n\nBased on your instructions: ${instructions}`
                }
            });
        }

        const { Configuration, OpenAIApi } = require("openai");
        const configuration = new Configuration({ apiKey: process.env.OPENAI_API_KEY || process.env.OPENAPI_KEY });
        const openai = new OpenAIApi(configuration);

        const response = await openai.createChatCompletion({
            model: "gpt-3.5-turbo-16k", // Using larger context window for long contracts
            messages: [{ role: "user", content: prompt }],
            temperature: 0.3
        });

        let resultText = response.data.choices[0].message.content;
        if (resultText.startsWith('```json')) {
            resultText = resultText.replace(/```json/g, '').replace(/```/g, '').trim();
        }

        const contract = JSON.parse(resultText);
        res.json({ contract });
    } catch (err) { next(err); }
};

exports.downloadContractPDF = async (req, res, next) => {
    try {
        const { contractTitle, contractText, clientId } = req.body;
        if (!contractText) return res.status(400).json({ error: 'Contract text is required' });

        let clientObj = null;
        if (clientId) {
            const Lead = req.tenantDb.model('Lead');
            const Account = req.tenantDb.model('Account');
            const Contact = req.tenantDb.model('Contact');
            clientObj = await Lead.findById(clientId) || await Account.findById(clientId) || await Contact.findById(clientId);
        }

        const { generateContractPDF } = require('../utils/pdf.utils');
        const doc = new (require('pdfkit'))({ margin: 50 });
        const filename = `${contractTitle ? contractTitle.replace(/\s+/g, '_') : 'Contract'}.pdf`;

        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);

        doc.pipe(res);
        generateContractPDF(doc, { contractTitle, contractText }, req.company, clientObj);
        doc.end();
    } catch (err) { next(err); }
};

exports.emailContract = async (req, res, next) => {
    try {
        const { contractTitle, contractText, clientId, email } = req.body;
        if (!contractText || (!clientId && !email)) {
            return res.status(400).json({ error: 'Contract text and a recipient email or client selection is required.' });
        }

        const Settings = req.tenantDb.model('Settings');
        const settings = await Settings.findOne();
        if (!settings || !settings.smtpHost) return res.status(400).json({ error: 'SMTP Settings are not configured.' });

        let clientObj = null;
        let recipientEmail = email;

        if (clientId) {
            const Lead = req.tenantDb.model('Lead');
            const Account = req.tenantDb.model('Account');
            const Contact = req.tenantDb.model('Contact');
            clientObj = await Lead.findById(clientId) || await Account.findById(clientId) || await Contact.findById(clientId);
            if (clientObj && !recipientEmail) recipientEmail = clientObj.email;
        }

        if (!recipientEmail) return res.status(400).json({ error: 'No recipient email found.' });

        const { generateContractPDF } = require('../utils/pdf.utils');
        const doc = new (require('pdfkit'))({ margin: 50 });
        
        let chunks = [];
        doc.on('data', chunk => chunks.push(chunk));
        
        generateContractPDF(doc, { contractTitle, contractText }, req.company, clientObj);

        doc.on('end', async () => {
            try {
                const pdfBuffer = Buffer.concat(chunks);
                const emailService = require('../services/email.service');
                
                const result = await emailService.sendGenericEmail(recipientEmail, 
                    `${req.company?.companyName || 'IMS'} - ${contractTitle || 'Legal Agreement'}`,
                    `Hello,\n\nPlease find the attached ${contractTitle || 'document'} prepared for you by ${req.company?.companyName || 'our team'}.\n\nBest regards,\n${req.user.name}`,
                    [
                        {
                            filename: `${contractTitle ? contractTitle.replace(/\s+/g, '_') : 'Contract'}.pdf`,
                            content: pdfBuffer
                        }
                    ], 
                req.tenantDb);

                if (result.success) {
                    // Log the activity
                    await req.tenantDb.model('SalesActivity').create({
                        type: 'email',
                        relatedContact: clientObj?._id || null,
                        notes: `Sent Contract: ${contractTitle} to ${recipientEmail}`,
                        owner: req.user._id
                    });
                    res.json({ message: 'Contract emailed successfully to ' + recipientEmail });
                } else {
                    res.status(500).json({ error: 'Failed to send email' });
                }
            } catch (error) {
                console.error(error);
                if (!res.headersSent) res.status(500).json({ error: 'Error sending email' });
            }
        });
        
        doc.end();
    } catch (err) { next(err); }
};

exports.importLeads = async (req, res, next) => {
    try {
        const { leads } = req.body;
        if (!Array.isArray(leads) || leads.length === 0) {
            return res.status(400).json({ error: 'No leads provided' });
        }

        const Lead = req.tenantDb.model('Lead');
        const newLeads = leads.map(l => ({
            ...l,
            assignedSalesRep: l.assignedSalesRep || req.user._id,
        }));

        const inserted = await Lead.insertMany(newLeads);
        await logAction(req.user._id, 'IMPORT_LEADS', 'lead', null, { count: inserted.length }, req);

        const Settings = req.tenantDb.model('Settings');
        const settings = await Settings.findOne();

        // Run background scoring
        inserted.forEach(async l => {
            l.leadScore = scoreLead(l, settings?.salesConfig?.leadScoring);
            await l.save();
        });

        // Rule Engine Triggers
        Promise.all(inserted.map(l => SalesRuleEngine.onLeadCreated(req.tenantDb, l._id)))
            .catch(err => console.error('[SalesRuleEngine] Background batch rule trigger failed:', err));

        res.status(201).json({ message: `Successfully imported ${inserted.length} leads`, count: inserted.length });
    } catch (err) { next(err); }
};

exports.updateLead = async (req, res, next) => {
    try {
        const { id } = req.params;
        const Lead = req.tenantDb.model('Lead');
        
        // Use findById then save to ensure hooks and full document context
        const lead = await Lead.findById(id);
        if (!lead) {
            return res.status(404).json({ error: 'Lead not found' });
        }

        // Update doc properties
        Object.keys(req.body).forEach(key => {
            lead[key] = req.body[key];
        });

        // Trigger rescoring (updates leadScore field in the same doc)
        try {
            const Settings = req.tenantDb.model('Settings');
            const settings = await Settings.findOne();
            await SalesService.calculateLeadScore(req.tenantDb, lead, settings);
        } catch (scoringErr) {
            console.warn('[Sales Pipeline] Lead scoring failed:', scoringErr.message);
        }

        try {
            await lead.save();
        } catch (saveErr) {
            if (saveErr.name === 'ValidationError') {
                const fields = Object.keys(saveErr.errors).join(', ');
                console.error(`[Sales Pipeline] Validation failed for: ${fields}`, saveErr.errors);
                // Return a clear error to the frontend
                return res.status(400).json({ error: `One or more fields are invalid: ${fields}` });
            }
            throw saveErr;
        }



        // Trigger n8n webhook (non-blocking)
        try {
            const { triggerN8nWebhook } = require('../routes/webhook.routes');
            triggerN8nWebhook('update-lead', {
                leadId: lead._id,
                name: lead.name,
                company: lead.company,
                status: lead.status,
                assignedSalesRep: lead.assignedSalesRep
            });
        } catch (webhookErr) {
            console.warn('[Sales Pipeline] Webhook trigger failed:', webhookErr.message);
        }

        res.json({ lead });
    } catch (err) { 
        console.error('[Sales Pipeline] updateLead error:', err);
        next(err); 
    }
};


exports.deleteLead = async (req, res, next) => {
    try {
        const Lead = req.tenantDb.model('Lead');
        await Lead.findByIdAndUpdate(req.params.id, { deletedAt: new Date() });
        res.json({ message: 'Lead deleted' });
    } catch (err) { next(err); }
};

exports.convertLead = async (req, res, next) => {
    try {
        const { tenantDb, user } = req;
        const Lead = tenantDb.model('Lead');
        const Account = tenantDb.model('Account');
        const Contact = tenantDb.model('Contact');
        const Opportunity = tenantDb.model('Opportunity');

        const lead = await Lead.findById(req.params.id);
        if (!lead) return res.status(404).json({ error: 'Lead not found' });
        if (lead.status === 'converted') return res.status(400).json({ error: 'This lead has already been converted.' });

        // 1. Resolve Account (Check for duplication)
        let account = await Account.findOne({ 
            companyName: { $regex: new RegExp(`^${lead.company.trim()}$`, 'i') } 
        });
        
        let accountCreated = false;
        if (!account) {
            account = await Account.create({
                companyName: lead.company.trim(),
                industry: lead.industry,
                employeeCount: lead.companySize,
                assignedManager: user._id
            });
            accountCreated = true;
            await logAction(user._id, 'CREATE_ACCOUNT', 'account', account._id, { note: 'Auto-created via lead conversion' }, req);
        }

        // 2. Resolve Contact (Check for duplication within account)
        let contact = await Contact.findOne({ 
            accountId: account._id,
            $or: [
                { email: lead.email },
                { name: lead.name }
            ]
        });

        if (!contact) {
            contact = await Contact.create({
                accountId: account._id,
                name: lead.name,
                email: lead.email,
                phone: lead.phone
            });
            await logAction(user._id, 'CREATE_CONTACT', 'contact', contact._id, { accountId: account._id }, req);
        }

        // 3. Create Opportunity
        const opp = await Opportunity.create({
            title: `Deal with ${lead.company}`,
            accountId: account._id,
            contactId: contact._id,
            leadId: lead._id,
            value: lead.value || 0,
            stage: 'Qualified',
            owner: user._id,
            priorityScore: (lead.leadScore || 0)
        });
        await logAction(user._id, 'CREATE_OPPORTUNITY', 'opportunity', opp._id, { leadId: lead._id }, req);

        // 4. Update Lead Status
        lead.status = 'converted';
        await lead.save();

        // 5. Automatic Activity Log
        await tenantDb.model('SalesActivity').create({
            type: 'task',
            relatedLead: lead._id,
            relatedAccount: account._id,
            relatedContact: contact._id,
            relatedDeal: opp._id,
            notes: `Converted lead into account and opportunity: ${opp.title}`,
            owner: user._id
        });

        res.json({ 
            message: accountCreated ? 'Lead converted into new Account' : 'Lead linked to existing Account', 
            account, 
            contact, 
            opportunity: opp 
        });
    } catch (err) { 
        console.error('[Sales Controller] convertLead error:', err);
        next(err); 
    }
};

// -------------------------------------------------------------
// OPPORTUNITIES
// -------------------------------------------------------------
exports.getOpportunities = async (req, res, next) => {
    try {
        const page = parseInt(req.query.page, 10) || 1;
        const limit = parseInt(req.query.limit, 10) || 100;
        const skip = (page - 1) * limit;

        const Opportunity = req.tenantDb.model('Opportunity');
        const opportunities = await Opportunity.find()
            .populate('accountId', 'companyName')
            .populate('owner', 'name email')
            .sort({ priorityScore: -1 })
            .skip(skip)
            .limit(limit)
            .lean();

        const total = await Opportunity.countDocuments();
        res.json({ opportunities, pagination: { total, page, limit, pages: Math.ceil(total / limit) } });
    } catch (err) { next(err); }
};

exports.createOpportunity = async (req, res, next) => {
    try {
        const Opportunity = req.tenantDb.model('Opportunity');
        const opp = await Opportunity.create({ ...req.body, owner: req.user._id });

        // Automatic Activity Log
        await req.tenantDb.model('SalesActivity').create({
            type: 'task',
            relatedDeal: opp._id,
            relatedAccount: opp.accountId,
            notes: `New opportunity created: ${opp.title}`,
            owner: req.user._id
        });

        const Settings = req.tenantDb.model('Settings');
        const settings = await Settings.findOne();
        opp.probability = calculateWinProbability(opp.stage, opp.engagementScore, settings?.salesConfig?.opportunityStages);
        await opp.save();

        res.status(201).json({ opportunity: opp });
    } catch (err) { next(err); }
};

exports.updateOpportunity = async (req, res, next) => {
    try {
        const Opportunity = req.tenantDb.model('Opportunity');
        const oldOpp = await Opportunity.findById(req.params.id);
        const opp = await Opportunity.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });

        const Settings = req.tenantDb.model('Settings');
        const settings = await Settings.findOne();
        opp.probability = calculateWinProbability(opp.stage, opp.engagementScore, settings?.salesConfig?.opportunityStages);
        await opp.save();

        let message = 'Opportunity updated successfully';
        if (req.body.stage === 'ClosedWon' && oldOpp.stage !== 'ClosedWon' && !opp.projectId) {
            message = 'Opportunity marked as Closed Won. You can now convert it to a project.';
        }

        res.json({ opportunity: opp, message });
    } catch (err) { next(err); }
};

exports.createProjectFromOpportunity = async (req, res, next) => {
    try {
        const { tenantDb, user } = req;
        const Opportunity = tenantDb.model('Opportunity');
        const Project = tenantDb.model('Project');

        const opp = await Opportunity.findById(req.params.id);
        if (!opp) return res.status(404).json({ error: 'Opportunity not found' });

        if (opp.projectId) {
            return res.status(400).json({ error: 'Project already exists for this opportunity' });
        }

        // Create Project
        const project = await Project.create({
            name: opp.title,
            description: `Project created from CRM Opportunity: ${opp.title}`,
            status: 'Proposed',
            budget: opp.value || 0,
            ownerId: user._id,
            accountId: opp.accountId,
            opportunityId: opp._id,
            memberIds: [user._id],
            clientIds: [] // Can be linked later from Account contacts
        });

        // Link project back to opportunity
        opp.projectId = project._id;
        await opp.save();

        res.status(201).json({
            message: 'Project created and linked successfully',
            project,
            opportunity: opp
        });
    } catch (err) { next(err); }
};

// -------------------------------------------------------------
// ACCOUNTS & CONTACTS
// -------------------------------------------------------------
exports.getAccounts = async (req, res, next) => {
    try {
        const page = parseInt(req.query.page, 10) || 1;
        const limit = parseInt(req.query.limit, 10) || 100;
        const skip = (page - 1) * limit;

        const Account = req.tenantDb.model('Account');
        const accountsRaw = await Account.find()
            .sort({ clv: -1 })
            .skip(skip)
            .limit(limit)
            .lean();

        // Compute Risk Index dynamically
        const Opportunity = req.tenantDb.model('Opportunity');
        const Contact = req.tenantDb.model('Contact');
        const moment = require('moment');

        const accounts = await Promise.all(accountsRaw.map(async acc => {
            const [lostDeals, staleContacts] = await Promise.all([
                Opportunity.countDocuments({ accountId: acc._id, stage: 'ClosedLost' }),
                Contact.countDocuments({
                    accountId: acc._id,
                    lastContacted: { $lt: moment().subtract(60, 'days').toDate() }
                })
            ]);

            const riskIndex = calculateCustomerRiskIndex(lostDeals, staleContacts);
            let healthStatus = 'Healthy';
            if (riskIndex > 60) healthStatus = 'At Risk';
            if (riskIndex > 90) healthStatus = 'Churned';

            return { ...acc, riskIndex, healthStatus };
        }));

        const total = await Account.countDocuments();
        res.json({ accounts, pagination: { total, page, limit, pages: Math.ceil(total / limit) } });
    } catch (err) { next(err); }
};

exports.createAccount = async (req, res, next) => {
    try {
        const Account = req.tenantDb.model('Account');
        const account = await Account.create({
            ...req.body,
            assignedManager: req.user._id
        });
        
        const { logAction } = require('../middleware/audit');
        await logAction(req.user._id, 'CREATE_ACCOUNT', 'account', account._id, { companyName: account.companyName }, req);
        
        res.status(201).json({ account });
    } catch (err) { next(err); }
};

exports.updateAccount = async (req, res, next) => {
    try {
        const Account = req.tenantDb.model('Account');
        const account = await Account.findByIdAndUpdate(req.params.id, req.body, { new: true });
        if (!account) return res.status(404).json({ error: 'Account not found' });
        
        const { logAction } = require('../middleware/audit');
        await logAction(req.user._id, 'UPDATE_ACCOUNT', 'account', account._id, { companyName: account.companyName }, req);
        
        res.json({ account });
    } catch (err) { next(err); }
};

exports.deleteAccount = async (req, res, next) => {
    try {
        const Account = req.tenantDb.model('Account');
        const account = await Account.findByIdAndDelete(req.params.id);
        if (!account) return res.status(404).json({ error: 'Account not found' });
        
        const { logAction } = require('../middleware/audit');
        await logAction(req.user._id, 'DELETE_ACCOUNT', 'account', account._id, { companyName: account.companyName }, req);
        
        res.json({ message: 'Account deleted' });
    } catch (err) { next(err); }
};

exports.getContacts = async (req, res, next) => {
    try {
        const page = parseInt(req.query.page, 10) || 1;
        const limit = parseInt(req.query.limit, 10) || 100;
        const skip = (page - 1) * limit;

        const Contact = req.tenantDb.model('Contact');
        const contacts = await Contact.find()
            .populate('accountId', 'companyName')
            .skip(skip)
            .limit(limit)
            .lean();

        const total = await Contact.countDocuments();
        res.json({ contacts, pagination: { total, page, limit, pages: Math.ceil(total / limit) } });
    } catch (err) { next(err); }
};

exports.getContact = async (req, res, next) => {
    try {
        const Contact = req.tenantDb.model('Contact');
        const contact = await Contact.findById(req.params.id).populate('accountId', 'companyName clv industry');

        if (!contact) return res.status(404).json({ error: 'Contact not found' });

        const Opportunity = req.tenantDb.model('Opportunity');
        const opportunities = await Opportunity.find({ accountId: contact.accountId })
            .select('title value stage probability expectedCloseDate')
            .lean();

        const SalesActivity = req.tenantDb.model('SalesActivity');
        const activities = await SalesActivity.find({
            $or: [
                { relatedAccount: contact.accountId },
                { relatedContact: contact._id }
            ]
        })
            .populate('owner', 'name')
            .sort({ timestamp: -1 })
            .limit(20)
            .lean();

        res.json({ contact, opportunities, activities });
    } catch (err) { next(err); }
};

exports.createContact = async (req, res, next) => {
    try {
        const { tenantDb, body, user } = req;
        const Contact = tenantDb.model('Contact');

        // 1. Duplication Check (By Email)
        if (body.email) {
            const existingByEmail = await Contact.findOne({ email: body.email.trim().toLowerCase() });
            if (existingByEmail) {
                return res.status(400).json({ 
                    error: 'A contact with this email already exists.',
                    duplicateId: existingByEmail._id 
                });
            }
        }

        // 2. Duplication Check (By Name within Account)
        if (body.accountId && body.name) {
            const existingByName = await Contact.findOne({
                accountId: body.accountId,
                name: { $regex: new RegExp(`^${body.name.trim()}$`, 'i') }
            });
            if (existingByName) {
                return res.status(400).json({ 
                    error: 'A contact with this name already exists in this account.',
                    duplicateId: existingByName._id 
                });
            }
        }

        const contact = await Contact.create(body);
        
        const { logAction } = require('../middleware/audit');
        await logAction(user._id, 'CREATE_CONTACT', 'contact', contact._id, { name: contact.name }, req);
        
        res.status(201).json({ contact });
    } catch (err) { 
        console.error('[Sales Controller] createContact error:', err);
        next(err); 
    }
};

exports.updateContact = async (req, res, next) => {
    try {
        const Contact = req.tenantDb.model('Contact');
        const contact = await Contact.findByIdAndUpdate(req.params.id, req.body, { new: true });
        if (!contact) return res.status(404).json({ error: 'Contact not found' });
        
        const { logAction } = require('../middleware/audit');
        await logAction(req.user._id, 'UPDATE_CONTACT', 'contact', contact._id, { name: contact.name }, req);
        
        res.json({ contact });
    } catch (err) { next(err); }
};

exports.deleteContact = async (req, res, next) => {
    try {
        const Contact = req.tenantDb.model('Contact');
        const contact = await Contact.findByIdAndDelete(req.params.id);
        if (!contact) return res.status(404).json({ error: 'Contact not found' });
        
        const { logAction } = require('../middleware/audit');
        await logAction(req.user._id, 'DELETE_CONTACT', 'contact', contact._id, { name: contact.name }, req);
        
        res.json({ message: 'Contact deleted' });
    } catch (err) { next(err); }
};

// -------------------------------------------------------------
// ACTIVITIES
// -------------------------------------------------------------
exports.getActivities = async (req, res, next) => {
    try {
        const page = parseInt(req.query.page, 10) || 1;
        const limit = parseInt(req.query.limit, 10) || 100;
        const skip = (page - 1) * limit;

        const SalesActivity = req.tenantDb.model('SalesActivity');
        const activities = await SalesActivity.find()
            .populate('relatedLead', 'name company')
            .populate('relatedDeal', 'title value')
            .populate('relatedAccount', 'companyName')
            .populate('relatedContact', 'name email')
            .populate('owner', 'name')
            .sort({ timestamp: -1 })
            .skip(skip)
            .limit(limit)
            .lean();

        const total = await SalesActivity.countDocuments();
        res.json({ activities, pagination: { total, page, limit, pages: Math.ceil(total / limit) } });
    } catch (err) { next(err); }
};

exports.createActivity = async (req, res, next) => {
    try {
        const SalesActivity = req.tenantDb.model('SalesActivity');
        const activity = await SalesActivity.create({
            ...req.body,
            owner: req.user._id
        });

        const populatedActivity = await SalesActivity.findById(activity._id)
            .populate('relatedLead', 'name company')
            .populate('relatedDeal', 'title value')
            .populate('relatedAccount', 'companyName')
            .populate('relatedContact', 'name email')
            .populate('owner', 'name')
            .lean();

        res.status(201).json({ activity: populatedActivity });
    } catch (err) { next(err); }
};

// -------------------------------------------------------------
// AI ENHANCEMENTS (Phase 5)
// -------------------------------------------------------------
exports.generateEmailDraft = async (req, res, next) => {
    try {
        const { contextMessage } = req.body;
        const Settings = req.tenantDb.model('Settings');
        const settings = await Settings.findOne() || {};

        if (!settings.aiProvider || settings.aiProvider === 'none') {
            return res.status(400).json({ error: 'AI provider not configured in settings.' });
        }

        const draft = await AIAutomationService.draftSalesEmail(contextMessage, settings);
        res.json(draft);
    } catch (err) { next(err); }
};

exports.salesChatAssistant = async (req, res, next) => {
    try {
        const { query } = req.body;
        const Settings = req.tenantDb.model('Settings');
        const settings = await Settings.findOne() || {};

        if (!settings.aiProvider || settings.aiProvider === 'none') {
            return res.status(400).json({ error: 'AI provider not configured in settings.' });
        }

        // Gather quick context for the AI
        const [pipelines, leads] = await Promise.all([
            req.tenantDb.model('Opportunity').find({ stage: { $ne: 'ClosedLost' } }).select('title value stage priorityScore').lean(),
            req.tenantDb.model('Lead').find({ status: { $ne: 'Disqualified' } }).select('name companyName leadScore').lean()
        ]);

        const contextData = { pipelines, leads };

        const reply = await AIAutomationService.salesAssistantChat(query, contextData, settings);
        res.json(reply);
    } catch (err) { next(err); }
};
exports.deleteOpportunity = async (req, res, next) => {
    try {
        const Opportunity = req.tenantDb.model('Opportunity');
        const opp = await Opportunity.findByIdAndDelete(req.params.id);
        if (!opp) return res.status(404).json({ error: 'Opportunity not found' });

        const { logAction } = require('../middleware/audit');
        await logAction(req.user._id, 'DELETE_OPPORTUNITY', 'opportunity', opp._id, { title: opp.title }, req);

        res.json({ message: 'Opportunity deleted' });
    } catch (err) { next(err); }
};

// -------------------------------------------------------------
// QUOTATIONS
// -------------------------------------------------------------
exports.getQuotes = async (req, res, next) => {
    try {
        const page = parseInt(req.query.page, 10) || 1;
        const limit = parseInt(req.query.limit, 10) || 100;
        const skip = (page - 1) * limit;

        const Quote = req.tenantDb.model('Quote');


        const quotes = await Quote.find()
            .populate('clientId', 'name company')
            .populate('opportunityId', 'title')
            .populate('createdBy', 'name')
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(limit)
            .lean();

        const total = await Quote.countDocuments();
        res.json({ quotes, pagination: { total, page, limit, pages: Math.ceil(total / limit) } });
    } catch (err) { next(err); }
};

exports.createQuote = async (req, res, next) => {
    try {
        const Quote = req.tenantDb.model('Quote');


        // Generate a random quote number
        const quoteNumber = `QT-${Date.now().toString().slice(-6)}-${Math.floor(Math.random() * 1000)}`;

        const quote = await Quote.create({
            ...req.body,
            quoteNumber,
            companyId: req.company._id,
            createdBy: req.user._id
        });


        if (typeof logAction === 'function') {
            await logAction(req.user._id, 'CREATE_QUOTE', 'quote', quote._id, { quoteNumber }, req).catch(() => { });
        }

        res.status(201).json({ quote });
    } catch (err) { next(err); }
};

// -------------------------------------------------------------
// REVENUE
// -------------------------------------------------------------
exports.getRevenueStats = async (req, res, next) => {
    try {
        const { tenantDb } = req;
        const Opportunity = tenantDb.model('Opportunity');
        const moment = require('moment');

        // Total Closed Won Value
        const closedWon = await Opportunity.aggregate([
            { $match: { stage: 'ClosedWon' } },
            { $group: { _id: null, total: { $sum: '$value' } } }
        ]);

        // Monthly revenue trend (last 6 months)
        const sixMonthsAgo = moment().subtract(6, 'months').startOf('month').toDate();
        const monthlyTrendData = await Opportunity.aggregate([
            {
                $match: {
                    stage: 'ClosedWon',
                    expectedCloseDate: { $gte: sixMonthsAgo }
                }
            },
            {
                $group: {
                    _id: { $dateToString: { format: "%Y-%m", date: "$expectedCloseDate" } },
                    revenue: { $sum: '$value' },
                    deals: { $sum: 1 }
                }
            },
            { $sort: { _id: 1 } }
        ]);

        // MRR estimation (just basic average of total won to simulate MRR in absence of subscriptions)
        const totalRev = closedWon.length ? closedWon[0].total : 0;

        // Pipeline value (Open Opportunities)
        const pipeline = await Opportunity.aggregate([
            { $match: { stage: { $nin: ['ClosedWon', 'ClosedLost'] } } },
            { $group: { _id: null, total: { $sum: '$value' } } }
        ]);

        const pipelineValue = pipeline.length ? pipeline[0].total : 0;

        // Pipeline by stage
        const pipelineByStage = await Opportunity.aggregate([
            { $match: { stage: { $nin: ['ClosedWon', 'ClosedLost'] } } },
            { $group: { _id: '$stage', count: { $sum: 1 }, totalValue: { $sum: '$value' } } },
            { $sort: { totalValue: -1 } }
        ]);

        // Win vs Loss Ratio
        const winLoss = await Opportunity.aggregate([
            { $match: { stage: { $in: ['ClosedWon', 'ClosedLost'] } } },
            { $group: { _id: '$stage', count: { $sum: 1 } } }
        ]);

        let wonCount = 0; let lostCount = 0;
        winLoss.forEach(st => {
            if (st._id === 'ClosedWon') wonCount = st.count;
            if (st._id === 'ClosedLost') lostCount = st.count;
        });

        // Recent Top Won Deals
        const topDeals = await Opportunity.find({ stage: 'ClosedWon' }).sort({ value: -1 }).limit(5).select('title value expectedCloseDate').lean();

        res.json({
            overview: {
                totalRevenue: totalRev,
                mrr: totalRev * 0.05, // simulated MRR as 5% of total value
                arr: totalRev * 0.05 * 12,
                pipelineValue: pipelineValue,
                wonDeals: wonCount,
                lostDeals: lostCount
            },
            monthlyTrend: monthlyTrendData.map(t => ({
                month: moment(t._id, 'YYYY-MM').format('MMM YYYY'),
                revenue: t.revenue,
                deals: t.deals
            })),
            pipelineByStage: pipelineByStage.map(s => ({ stage: s._id, count: s.count, value: s.totalValue })),
            topDeals
        });

    } catch (err) { next(err); }
};

// -------------------------------------------------------------
// QUOTATION ACTIONS (EXPANDED)
// -------------------------------------------------------------

exports.updateQuote = async (req, res, next) => {
    try {
        const Quote = req.tenantDb.model('Quote');
        const quote = await Quote.findByIdAndUpdate(req.params.id, req.body, { new: true });
        if (!quote) return res.status(404).json({ error: 'Quote not found' });

        if (typeof logAction === 'function') {
            await logAction(req.user._id, 'UPDATE_QUOTE', 'quote', quote._id, { quoteNumber: quote.quoteNumber }, req).catch(() => { });
        }

        res.json({ quote });
    } catch (err) { next(err); }
};

exports.deleteQuote = async (req, res, next) => {
    try {
        const Quote = req.tenantDb.model('Quote');
        const quote = await Quote.findByIdAndDelete(req.params.id);
        if (!quote) return res.status(404).json({ error: 'Quote not found' });

        if (typeof logAction === 'function') {
            await logAction(req.user._id, 'DELETE_QUOTE', 'quote', quote._id, { quoteNumber: quote.quoteNumber }, req).catch(() => { });
        }

        res.json({ message: 'Quote deleted successfully' });
    } catch (err) { next(err); }
};

exports.generateQuotePDF = async (req, res, next) => {
    try {
        const Quote = req.tenantDb.model('Quote');
        const quote = await Quote.findById(req.params.id).populate('clientId');
        if (!quote) return res.status(404).json({ error: 'Quote not found' });

        const doc = new PDFDocument({ margin: 50 });
        const filename = `Quote_${quote.quoteNumber}.pdf`;

        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);

        doc.pipe(res);
        generateQuotationPDF(doc, quote, req.company);
        doc.end();
    } catch (err) { next(err); }
};

exports.sendQuoteEmail = async (req, res, next) => {
    try {
        const { tenantDb, user } = req;
        const Settings = tenantDb.model('Settings');
        const Quote = tenantDb.model('Quote');

        const settings = await Settings.findOne();
        const hasSmtp = settings && settings.smtpHost && settings.smtpUser && settings.smtpPass;

        if (!hasSmtp) {
            const isAdmin = user.role === 'admin' || user.role === 'superadmin';
            const message = isAdmin
                ? 'Email configuration missing. Please go to Settings > Email and configure your SMTP settings to enable sending quotes.'
                : 'Email configuration is not set up. Please contact your system administrator to configure SMTP settings.';
            return res.status(400).json({ error: message, type: 'SMTP_MISSING' });
        }

        const quote = await Quote.findById(req.params.id).populate('clientId');
        if (!quote) return res.status(404).json({ error: 'Quote not found' });

        const emailService = require('../services/email.service');
        const recipientEmail = req.body.email || quote.clientId?.email;

        if (!recipientEmail) {
            return res.status(400).json({ error: 'Recipient email is missing. Please provide an email address.' });
        }

        // Generate PDF in memory
        const doc = new PDFDocument();
        let chunks = [];
        doc.on('data', chunk => chunks.push(chunk));
        
        // Generate professional Enterprise PDF using the unified utility
        generateQuotationPDF(doc, quote, req.company);

        // Register end listener BEFORE ending the document to avoid missing the event
        doc.on('end', async () => {
            try {
                const pdfBuffer = Buffer.concat(chunks);

                const result = await emailService.sendQuotationEmail(recipientEmail, {
                    quoteNumber: quote.quoteNumber,
                    grandTotal: quote.grandTotal,
                    validUntil: new Date(quote.validUntil).toLocaleDateString(),
                    userName: req.user.name,
                    clientName: quote.clientId?.name || 'Customer',
                    viewUrl: `${process.env.CLIENT_URL || 'http://localhost:3000'}/dashboard/sales/quotes/${quote._id}`
                }, [
                    {
                        filename: `Quote_${quote.quoteNumber}.pdf`,
                        content: pdfBuffer
                    }
                ], tenantDb);

                if (result.success) {
                    // Create SalesActivity for the email
                    await tenantDb.model('SalesActivity').create({
                        type: 'email',
                        relatedDeal: quote.opportunityId,
                        relatedContact: quote.clientId,
                        notes: `Sent quotation ${quote.quoteNumber} to ${recipientEmail}`,
                        owner: user._id
                    });

                    if (typeof logAction === 'function') {
                        await logAction(req.user._id, 'SEND_QUOTE_EMAIL', 'quote', quote._id, { quoteNumber: quote.quoteNumber, recipient: recipientEmail }, req).catch(() => { });
                    }
                    res.json({ message: 'Quotation sent successfully to ' + recipientEmail });
                } else {
                    res.status(500).json({ error: 'Failed to send email: ' + result.error });
                }
            } catch (err) {
                console.error('[sendQuoteEmail Callback Error]', err);
                if (!res.headersSent) {
                    res.status(500).json({ error: 'Internal server error during email dispatch.' });
                }
            }
        });

        // Now end the document
        doc.end();


    } catch (err) { next(err); }
};
