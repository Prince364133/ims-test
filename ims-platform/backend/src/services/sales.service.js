'use strict';

const mongoose = require('mongoose');
const moment = require('moment');
const salesMath = require('../utils/salesMath');

class SalesService {
    // ------------------------------------------------------------------------
    // [1-3] Scoring & Forecasting
    // ------------------------------------------------------------------------

    // [1] Lead Scoring: (CompanySize × W1) + (IndustryMatch × W2) + ...
    static async calculateLeadScore(tenantDb, leadIdOrDoc, settings) {
        let lead;
        const Lead = tenantDb.model('Lead');

        if (typeof leadIdOrDoc === 'string' || mongoose.Types.ObjectId.isValid(leadIdOrDoc)) {
            lead = await Lead.findById(leadIdOrDoc);
        } else {
            lead = leadIdOrDoc;
        }

        if (!lead) throw new Error('Lead not found');

        const config = settings?.salesConfig?.leadScoring || {
            companySizeWeight: 0.3, industryWeight: 0.25, engagementWeight: 0.25, sourceWeight: 0.2
        };

        let sizeScore = lead.companySize > 500 ? 100 : lead.companySize > 50 ? 50 : 10;
        let indScore = ['Technology', 'SaaS', 'Finance'].includes(lead.industry) ? 100 : 50;
        let srcScore = lead.source === 'Inbound' ? 100 : lead.source === 'Referral' ? 80 : 30;

        lead.leadScore = Math.round(
            (sizeScore * config.companySizeWeight) +
            (indScore * config.industryWeight) +
            ((lead.engagementScore || 0) * (config.engagementWeight || 0.25)) +
            (srcScore * config.sourceWeight)
        ) || 0;

        // If we fetched it, we save it. If it was passed as doc, we just update the score field (caller saves)
        if (typeof leadIdOrDoc === 'string' || mongoose.Types.ObjectId.isValid(leadIdOrDoc)) {
            await lead.save();
        }
        
        return lead.leadScore;
    }


    // [2] Win Probability: StageWeight × EngagementScore
    static async calculateWinProbability(tenantDb, opportunityId, settings) {
        const Opportunity = tenantDb.model('Opportunity');
        const opp = await Opportunity.findById(opportunityId);
        if (!opp) throw new Error('Opportunity not found');

        const stages = settings?.salesConfig?.opportunityStages || {
            leadWeight: 0.1, qualifiedWeight: 0.3, demoWeight: 0.5, proposalWeight: 0.7, negotiationWeight: 0.85
        };

        const stageWeights = {
            'Lead': stages.leadWeight,
            'Qualified': stages.qualifiedWeight,
            'Demo': stages.demoWeight,
            'Proposal': stages.proposalWeight,
            'Negotiation': stages.negotiationWeight,
            'ClosedWon': 1.0,
            'ClosedLost': 0.0
        };

        const w1 = stageWeights[opp.stage] || 0.1;
        // Normalize engagement score (0-100) to a multiplier (0.5 to 1.5)
        const engMultiplier = 0.5 + (opp.engagementScore / 100);

        // Probability maxes out at 99% unless won
        let calcProb = Math.min(100, Math.round(w1 * engMultiplier * 100));
        if (opp.stage === 'ClosedWon') calcProb = 100;
        if (opp.stage === 'ClosedLost') calcProb = 0;

        opp.probability = calcProb;
        await opp.save();
        return calcProb;
    }

    // [3] Weighted Forecast: Σ (DealValue × WinProbability)
    static async calculateWeightedForecast(tenantDb, periodStr) {
        const Opportunity = tenantDb.model('Opportunity');
        const opps = await Opportunity.find({ stage: { $nin: ['ClosedWon', 'ClosedLost'] } });

        let totalExpected = 0;
        let totalWeighted = 0;

        opps.forEach(opp => {
            totalExpected += opp.value;
            totalWeighted += (opp.value * (opp.probability / 100));
        });

        const SalesForecast = tenantDb.model('SalesForecast');
        await SalesForecast.findOneAndUpdate(
            { period: periodStr, type: 'monthly' },
            { expectedRevenue: totalExpected, weightedRevenue: totalWeighted },
            { upsert: true, new: true }
        );

        return { expectedRevenue: totalExpected, weightedRevenue: totalWeighted };
    }

    // ------------------------------------------------------------------------
    // [4-7] Customer Value & Funnel
    // ------------------------------------------------------------------------

    // [4] Customer Lifetime Value (CLV)
    static async calculateCLV(tenantDb, accountId) {
        const Opportunity = tenantDb.model('Opportunity');
        const wonDeals = await Opportunity.find({ accountId, stage: 'ClosedWon' });

        if (!wonDeals.length) return 0;
        const avgDealValue = wonDeals.reduce((sum, d) => sum + d.value, 0) / wonDeals.length;
        const dealsPerYear = wonDeals.length; // Simplified for this prototype
        const retentionYears = 3; // Standard assumption

        const clv = Math.round(avgDealValue * dealsPerYear * retentionYears);
        const Account = tenantDb.model('Account');
        await Account.findByIdAndUpdate(accountId, { clv });
        return clv;
    }

    // [5] RFM Analysis (Recency, Frequency, Monetary)
    static async segmentAccountsRFM(tenantDb) {
        const Opportunity = tenantDb.model('Opportunity');
        const accounts = await tenantDb.model('Account').find();

        const segments = [];
        for (let acc of accounts) {
            const deals = await Opportunity.find({ accountId: acc._id, stage: 'ClosedWon' }).sort({ expectedCloseDate: -1 });
            if (!deals.length) continue;

            const recency = moment().diff(moment(deals[0].expectedCloseDate), 'days');
            const frequency = deals.length;
            const monetary = deals.reduce((sum, d) => sum + d.value, 0);

            let segment = 'At Risk';
            if (recency <= 90 && frequency >= 3) segment = 'Loyal';
            else if (recency <= 180 && frequency >= 1) segment = 'Active';

            segments.push({ accountId: acc._id, segment, r: recency, f: frequency, m: monetary });
        }
        return segments;
    }

    // [6] Funnel Conversion Rate
    static async calculateFunnelConversion(tenantDb) {
        const Lead = tenantDb.model('Lead');
        const Opportunity = tenantDb.model('Opportunity');

        const totalLeads = await Lead.countDocuments() || 1; // prevent div by zero
        const qualifiedLeads = await Lead.countDocuments({ status: { $in: ['qualified', 'converted'] } });

        // For proposal conversion, count deals in Proposal or later
        const totalProposals = await Opportunity.countDocuments({ stage: { $in: ['Proposal', 'Negotiation', 'ClosedWon', 'ClosedLost'] } }) || 1;
        const wonDeals = await Opportunity.countDocuments({ stage: 'ClosedWon' });

        return {
            leadConversionRate: (qualifiedLeads / totalLeads) * 100,
            proposalConversionRate: (wonDeals / totalProposals) * 100,
            dealWinRate: (wonDeals / totalProposals) * 100
        };
    }

    // [6b] Dashboard Realtime Charts
    static async calculateDashboardCharts(tenantDb) {
        try {
            const Opportunity = tenantDb.model('Opportunity');

            // Pipeline by stage
            const pipelineByStageAggr = await Opportunity.aggregate([
                { $match: { stage: { $ne: 'ClosedLost' } } },
                { $group: { _id: '$stage', total: { $sum: '$value' }, count: { $sum: 1 } } }
            ]);
            const pipelineByStage = pipelineByStageAggr.map(curr => ({ name: curr._id, value: curr.total, count: curr.count }));

            // Revenue by rep
            const revenueByRepAggr = await Opportunity.aggregate([
                { $match: { stage: 'ClosedWon' } },
                // Use lean lookup or check if users exist to avoid unwind failure if collection is empty
                { $lookup: { from: 'users', localField: 'owner', foreignField: '_id', as: 'rep' } },
                { $unwind: { path: '$rep', preserveNullAndEmptyArrays: true } },
                { $group: { _id: '$rep.name', total: { $sum: '$value' } } },
                { $sort: { total: -1 } },
                { $limit: 5 }
            ]).catch(e => { console.error('RevenueByRep agg failed:', e); return []; });

            const revenueByRep = revenueByRepAggr.filter(r => r._id).map(r => ({ name: r._id, revenue: r.total }));

            // 6-month Revenue vs Pipeline Trend
            const months = [];
            for (let i = 5; i >= 0; i--) {
                months.push(moment().subtract(i, 'months').format('YYYY-MM'));
            }

            const trendData = [];
            for (const m of months) {
                const startDate = moment(m, 'YYYY-MM').startOf('month').toDate();
                const endDate = moment(m, 'YYYY-MM').endOf('month').toDate();

                const won = await Opportunity.aggregate([
                    { $match: { stage: 'ClosedWon', expectedCloseDate: { $gte: startDate, $lte: endDate } } },
                    { $group: { _id: null, total: { $sum: '$value' } } }
                ]);

                const pipeline = await Opportunity.aggregate([
                    { $match: { stage: { $nin: ['ClosedWon', 'ClosedLost'] }, expectedCloseDate: { $gte: startDate, $lte: endDate } } },
                    { $group: { _id: null, total: { $sum: '$value' } } }
                ]);

                trendData.push({
                    name: moment(m, 'YYYY-MM').format('MMM'),
                    revenue: won.length ? won[0].total : 0,
                    pipeline: pipeline.length ? pipeline[0].total : 0,
                });
            }

            return {
                pipelineByStage: pipelineByStage || [],
                revenueByRep: revenueByRep || [],
                trendData: trendData || []
            };
        } catch (err) {
            console.error('[SalesService] calculateDashboardCharts failed:', err);
            return { pipelineByStage: [], revenueByRep: [], trendData: [] };
        }
    }

    // [7] Sales Cycle Length
    static async calculateSalesCycleLength(tenantDb) {
        const Opportunity = tenantDb.model('Opportunity');
        const wonDeals = await Opportunity.find({ stage: 'ClosedWon' });
        if (!wonDeals.length) return 0;

        let totalDays = 0;
        wonDeals.forEach(d => {
            const start = moment(d.createdAt);
            const close = moment(d.expectedCloseDate || d.updatedAt);
            totalDays += Math.max(1, close.diff(start, 'days'));
        });
        return Math.round(totalDays / wonDeals.length);
    }

    // ------------------------------------------------------------------------
    // [8-11] Deduplication, Priority & Churn
    // ------------------------------------------------------------------------

    // [8] Lead Deduplication (Levenshtein)
    static async findDuplicateLeads(tenantDb, leadName, email) {
        const Lead = tenantDb.model('Lead');
        const leads = await Lead.find({ status: { $ne: 'converted' } });
        let duplicates = [];
        for (let l of leads) {
            let similarity = salesMath.stringSimilarity(leadName, l.name);
            if (email && l.email === email) similarity = 1.0;
            if (similarity > 0.85) duplicates.push({ leadId: l._id, similarity });
        }
        return duplicates;
    }

    // [9] Priority Ranking
    static async rankOpportunities(tenantDb) {
        const Opportunity = tenantDb.model('Opportunity');
        const opps = await Opportunity.find({ stage: { $nin: ['ClosedWon', 'ClosedLost'] } });

        opps.forEach(async opp => {
            opp.priorityScore = (opp.value * opp.probability * (opp.engagementScore || 1)) / 10000;
            await opp.save();
        });
        return opps.sort((a, b) => b.priorityScore - a.priorityScore);
    }

    // [10] Churn Risk / Stagnation detection for Accounts
    static async detectChurnStagnation(tenantDb) {
        const Contact = tenantDb.model('Contact');
        const accountsAtRisk = [];
        const contacts = await Contact.find();

        for (let c of contacts) {
            if (c.lastContacted) {
                const daysSince = moment().diff(moment(c.lastContacted), 'days');
                if (daysSince > 60) accountsAtRisk.push(c.accountId);
            }
        }
        return [...new Set(accountsAtRisk)]; // Unique Account IDs
    }

    // [11] Stagnation Detection for Deals
    static async detectStagnantOpportunities(tenantDb, thresholdDays = 14) {
        const Opportunity = tenantDb.model('Opportunity');
        const opps = await Opportunity.find({ stage: { $nin: ['ClosedWon', 'ClosedLost'] } });
        const stagnant = [];
        opps.forEach(opp => {
            const daysSinceUpdate = moment().diff(moment(opp.updatedAt), 'days');
            if (daysSinceUpdate >= thresholdDays) stagnant.push(opp._id);
        });
        return stagnant;
    }

    // ------------------------------------------------------------------------
    // [12-15] Productivity, Balancing, Regression, Clustering
    // ------------------------------------------------------------------------

    // [12] Rep Productivity
    static async calculateRepProductivity(tenantDb, userId, settings) {
        const Opportunity = tenantDb.model('Opportunity');
        const SalesActivity = tenantDb.model('SalesActivity');

        const config = settings?.salesConfig?.repProductivity || {
            dealsClosedWeight: 0.5, revenueGeneratedWeight: 0.3, activitiesCompletedWeight: 0.2
        };

        const dealsClosed = await Opportunity.countDocuments({ owner: userId, stage: 'ClosedWon' });
        const revenue = await Opportunity.aggregate([
            { $match: { owner: userId, stage: 'ClosedWon' } },
            { $group: { _id: null, total: { $sum: '$value' } } }
        ]);
        const revValue = revenue.length ? revenue[0].total : 0;
        const activities = await SalesActivity.countDocuments({ owner: userId });

        // Normalized to a 100 point scale roughly
        const score = Math.round(
            (Math.min(dealsClosed * 5, 50) * config.dealsClosedWeight) +
            (Math.min(revValue / 1000, 50) * config.revenueGeneratedWeight) +
            (Math.min(activities * 2, 50) * config.activitiesCompletedWeight)
        );
        return score;
    }

    // [13] Workload Balancing
    static async suggestRepForLead(tenantDb) {
        const Lead = tenantDb.model('Lead');
        // Find rep with fewest assigned leads that are 'new' or 'contacted'
        const assignmentCounts = await Lead.aggregate([
            { $match: { status: { $in: ['new', 'contacted'] } } },
            { $group: { _id: '$assignedSalesRep', count: { $sum: 1 } } },
            { $sort: { count: 1 } }
        ]);
        return assignmentCounts.length ? assignmentCounts[0]._id : null;
    }

    // [14] K-Means Clustering for Segmentation
    static async clusterAccountsByValue(tenantDb) {
        const Account = tenantDb.model('Account');
        const accounts = await Account.find({ clv: { $gt: 0 } });
        if (accounts.length < 3) return [];

        const clvs = accounts.map(a => a.clv);
        const clusters = salesMath.simple1DKMeans(clvs, 3);

        return accounts.map((a, idx) => ({ accountId: a._id, clusterId: clusters[idx] }));
    }

    // [15] Logistic Regression Approximation for Win Likelihood
    static async calculateWinLikelihoodLogistic(tenantDb, opportunityId) {
        const Opportunity = tenantDb.model('Opportunity');
        const opp = await Opportunity.findById(opportunityId);
        if (!opp) return 0;

        // Z = b0 + b1(engagement) + b2(priority)
        const z = -2.0 + (opp.engagementScore * 0.05) + (opp.priorityScore * 0.1);
        return salesMath.sigmoid(z);
    }

    // ------------------------------------------------------------------------
    // [16-19] Engagement, Next Action, Meeting, Risk Index
    // ------------------------------------------------------------------------

    // [16] Email Engagement Scoring
    static calculateEmailEngagement(opens = 0, clicks = 0, replies = 0) {
        return (opens * 1) + (clicks * 2) + (replies * 5);
    }

    // [17] Next Best Action Engine
    static async determineNextBestAction(tenantDb, opportunityId) {
        const Opportunity = tenantDb.model('Opportunity');
        const opp = await Opportunity.findById(opportunityId);
        if (!opp) return 'No action';

        const daysSinceUpdate = moment().diff(moment(opp.updatedAt), 'days');
        if (daysSinceUpdate > 7) return 'Follow up email';
        if (opp.stage === 'Proposal') return 'Schedule negotiation call';
        if (opp.stage === 'Qualified') return 'Send product demo link';
        return 'Monitor engagement';
    }

    // [18] Meeting Effectiveness Score
    static calculateMeetingEffectiveness(durationMins, decisionsMade, actionItemsCount) {
        // High score for short meetings with many action items
        const efficiency = durationMins > 0 ? (actionItemsCount * 10) / durationMins : 0;
        return Math.min(100, Math.round(efficiency * 100 + decisionsMade * 20));
    }

    // [19] Customer Risk Index
    static async calculateCustomerRiskIndex(tenantDb, accountId) {
        const Opportunity = tenantDb.model('Opportunity');
        const Contact = tenantDb.model('Contact');

        let riskScore = 0;
        const lostDeals = await Opportunity.countDocuments({ accountId, stage: 'ClosedLost' });
        riskScore += lostDeals * 20;

        const staleContacts = await Contact.countDocuments({
            accountId, lastContacted: { $lt: moment().subtract(60, 'days').toDate() }
        });
        riskScore += staleContacts * 10;

        return Math.min(100, riskScore);
    }

    // ------------------------------------------------------------------------
    // [20-22] Time-Series, Market Basket, Cosine Similarity
    // ------------------------------------------------------------------------

    // [20] Revenue Trend / ARIMA / EMA
    static async calculateRevenueTrend(tenantDb) {
        const SalesForecast = tenantDb.model('SalesForecast');
        const forecats = await SalesForecast.find({ type: 'monthly' }).sort({ period: 1 });
        if (!forecats.length) return [];
        const revData = forecats.map(f => f.expectedRevenue);
        return salesMath.calculateEMA(revData, 3);
    }

    // [21] Market Basket Analysis
    static async performMarketBasketAnalysis(tenantDb) {
        // Assume Opportunity has a tags array representing products (not implemented in schema yet, but conceptual placeholder)
        const Opportunity = tenantDb.model('Opportunity');
        const wonDeals = await Opportunity.find({ stage: 'ClosedWon' });
        const baskets = wonDeals.filter(d => d.tags && d.tags.length > 0).map(d => d.tags);
        return salesMath.getFrequentPairs(baskets, 0.1);
    }

    // [22] Cosine Similarity (Lookalikes)
    static async findLookalikeAccounts(tenantDb, sourceAccountId) {
        const Account = tenantDb.model('Account');
        const targetAcc = await Account.findById(sourceAccountId);
        const allAccs = await Account.find({ _id: { $ne: sourceAccountId } });

        if (!targetAcc) return [];

        const targetVec = [targetAcc.employeeCount || 1, targetAcc.annualRevenue || 1, targetAcc.clv || 1];
        const results = [];

        for (let acc of allAccs) {
            const vec = [acc.employeeCount || 1, acc.annualRevenue || 1, acc.clv || 1];
            const sim = salesMath.cosineSimilarity(targetVec, vec);
            if (sim > 0.8) results.push({ accountId: acc._id, similarity: sim });
        }
        return results.sort((a, b) => b.similarity - a.similarity);
    }

    // ------------------------------------------------------------------------
    // [23-25] Anomalies, Territories, Action Items
    // ------------------------------------------------------------------------

    // [23] Activity Pattern Alerting
    static async detectActivityAnomalies(tenantDb, userId) {
        const SalesActivity = tenantDb.model('SalesActivity');
        const lastWeek = await SalesActivity.countDocuments({
            owner: userId, timestamp: { $gte: moment().subtract(7, 'days').toDate() }
        });
        const typicalWeeklyRate = 20; // Hardcoded default for prototype
        if (lastWeek < typicalWeeklyRate * 0.5) return 'Activity unusually low';
        return 'Normal';
    }

    // [24] Territory Optimization
    static async optimizeTerritories(tenantDb) {
        const Account = tenantDb.model('Account');
        const accsByCountry = await Account.aggregate([
            { $group: { _id: '$country', count: { $sum: 1 }, totalRev: { $sum: '$annualRevenue' } } }
        ]);
        return accsByCountry;
    }

    // [25] Keyword Action Item Detection
    static extractActionItemsFromTranscription(text) {
        return salesMath.extractActionItems(text);
    }
}

module.exports = SalesService;
