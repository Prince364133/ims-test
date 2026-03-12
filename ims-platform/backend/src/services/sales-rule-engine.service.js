'use strict';

const SalesService = require('./sales.service');
const AutomationService = require('./automation.service');
const { triggerN8nWebhook } = require('../routes/webhook.routes');

/**
 * Deterministic Rule Engine for Sales Context-Aware Suggestions 
 * and Automated Triggers.
 */
class SalesRuleEngine {

    /**
     * Triggered when a new lead is created
     */
    static async onLeadCreated(tenantDb, leadId) {
        const Lead = tenantDb.model('Lead');
        const SalesTask = tenantDb.model('SalesTask');

        const lead = await Lead.findById(leadId);
        if (!lead || !lead.assignedSalesRep) return;

        // Rule 0: Auto-create a call task for new assigned leads
        await SalesTask.create({
            title: `Initial Call with Lead: ${lead.name}`,
            description: `Automated rule: Reach out to new lead ${lead.name} from ${lead.company}.`,
            dueDate: new Date(Date.now() + 1 * 24 * 60 * 60 * 1000), // Due in 1 day
            relatedLead: lead._id,
            assignedTo: lead.assignedSalesRep,
            status: 'pending'
        });
    }

    /**
     * Triggered when an opportunity stage changes.
     */
    static async onOpportunityStageChange(tenantDb, opportunityId, newStage, ownerId) {
        const Opportunity = tenantDb.model('Opportunity');
        const SalesTask = tenantDb.model('SalesTask');

        const opp = await Opportunity.findById(opportunityId);
        if (!opp) return;

        // Rule 1: If moved to Proposal, auto-schedule a follow-up task
        if (newStage === 'Proposal') {
            await SalesTask.create({
                title: `Follow up on Proposal for ${opp.title}`,
                description: 'Automatically created task. Please check if the client has reviewed the proposal.',
                dueDate: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000), // 3 days from now
                relatedDeal: opp._id,
                assignedTo: ownerId,
                status: 'pending'
            });

            // Trigger internal system notification
            await AutomationService.trigger({
                eventType: 'sales_proposal_sent',
                triggeredBy: ownerId,
                targetUser: ownerId,
                relatedItem: { itemId: opp._id, itemModel: 'Opportunity' },
                description: 'Proposal stage reached. Follow-up task scheduled.'
            }, tenantDb);

            // External Trigger (n8n Webhook)
            await triggerN8nWebhook('sales-proposal-update', { opportunityId, stage: newStage });
        }

        // Rule 2: If ClosedWon, trigger onboarding or account handover
        if (newStage === 'ClosedWon') {
            await AutomationService.trigger({
                eventType: 'deal_closed_won',
                triggeredBy: ownerId,
                relatedItem: { itemId: opp._id, itemModel: 'Opportunity' },
                description: `Deal ${opp.title} was won!`
            }, tenantDb);
            await triggerN8nWebhook('deal-closed-won', { opportunityId, value: opp.value });
        }
    }

    /**
     * Triggered on daily cron to catch stale pipelines
     */
    static async runDailyStagnationCheck(tenantDb) {
        // Find stagnant opportunities (> 7 days) to catch the risk early
        const stagnantOppIds = await SalesService.detectStagnantOpportunities(tenantDb, 7);

        if (stagnantOppIds.length > 0) {
            const Opportunity = tenantDb.model('Opportunity');
            const opps = await Opportunity.find({ _id: { $in: stagnantOppIds } });

            for (let opp of opps) {
                const lastActivityDate = opp.lastActivityDate || opp.updatedAt;
                const daysStagnant = (Date.now() - new Date(lastActivityDate).getTime()) / (1000 * 60 * 60 * 24);

                // Rule X: Late Follow-up Warning (> 10 days)
                if (daysStagnant >= 10 && opp.stage !== 'ClosedWon' && opp.stage !== 'ClosedLost') {
                    await AutomationService.trigger({
                        eventType: 'deal_stagnated',
                        triggeredBy: null, // System
                        targetUser: opp.owner,
                        relatedItem: { itemId: opp._id, itemModel: 'Opportunity' },
                        description: `Deal ${opp.title} has been stagnant for over 10 days. Needs follow-up.`
                    }, tenantDb);
                }

                // Rule Y: Deal Value vs Engagement Risk Warning
                if (opp.value >= 10000 && daysStagnant >= 7 && opp.stage !== 'ClosedWon' && opp.stage !== 'ClosedLost') {
                    await AutomationService.trigger({
                        eventType: 'high_value_deal_at_risk',
                        triggeredBy: null, // System
                        targetUser: opp.owner,
                        relatedItem: { itemId: opp._id, itemModel: 'Opportunity' },
                        description: `Risk Alert: High value deal ${opp.title} ($${opp.value}) is dormant for ${Math.floor(daysStagnant)} days.`
                    }, tenantDb);
                }
            }
        }
    }

    /**
     * Triggered by email webhooks (SendGrid/Mailgun)
     */
    static async handleEmailEngagementEvent(tenantDb, emailLogId, eventType) {
        const EmailLog = tenantDb.model('EmailLog');
        const Lead = tenantDb.model('Lead');

        const log = await EmailLog.findById(emailLogId);
        if (!log || !log.leadId) return;

        const lead = await Lead.findById(log.leadId);
        if (!lead) return;

        // Update Engagement Score algorithmically
        // Open = +1, Click = +2, Reply = +5
        if (eventType === 'open') lead.engagementScore += 1;
        if (eventType === 'click') lead.engagementScore += 2;
        if (eventType === 'reply') lead.engagementScore += 5;

        await lead.save();

        // Rule 4: High engagement but no booked meeting -> Suggest Call
        if (eventType === 'reply' || lead.engagementScore >= 10) {
            const SalesTask = tenantDb.model('SalesTask');
            const existingTask = await SalesTask.findOne({ relatedLead: lead._id, status: 'pending' });

            if (!existingTask && lead.assignedSalesRep) {
                await SalesTask.create({
                    title: `Call ${lead.name} due to high email engagement`,
                    dueDate: new Date(Date.now() + 1 * 24 * 60 * 60 * 1000), // 1 day
                    relatedLead: lead._id,
                    assignedTo: lead.assignedSalesRep,
                    status: 'pending'
                });
            }
        }
    }
}

module.exports = SalesRuleEngine;
