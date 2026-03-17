'use strict';

// Mocking logic to verify what metadata is passed to AutomationService
const AutomationServiceMock = {
    trigger: async (params, tenantDb) => {
        console.log('\n--- Automation Triggered ---');
        console.log('Event Type:', params.eventType);
        console.log('Metadata:', JSON.stringify(params.metadata, null, 2));
        console.log('----------------------------\n');
        
        // Let's simulate what handleEmailDispatch would do
        const params_mock = params;
        const user_mock = { name: 'Test User', email: 'test@example.com' };
        const companyName = 'Test Company';
        const clientUrl = 'http://localhost:3000';
        
        let templateData = {
            name: user_mock.name,
            companyName,
            ctaLink: clientUrl,
            ...params_mock.metadata
        };
        
        const message = `
            <div style="margin-bottom: 20px; padding: 15px; background-color: #f8fafc; border-radius: 8px; border-left: 4px solid #4f46e5;">
                <h3 style="margin-top: 0; color: #1e293b;">Task Assignment Details</h3>
                <p><strong>Task:</strong> ${params_mock.metadata.taskName}</p>
                <p><strong>Project:</strong> ${params_mock.metadata.projectName || 'Personal'}</p>
                <p><strong>Priority:</strong> <span style="text-transform: capitalize;">${params_mock.metadata.priority || 'medium'}</span></p>
                <p><strong>Due Date:</strong> ${params_mock.metadata.dueDate || 'No due date'}</p>
                <p><strong>Assigned By:</strong> ${params_mock.metadata.assignedBy || 'System'}</p>
                <div style="margin-top: 15px; padding-top: 10px; border-top: 1px solid #e2e8f0;">
                    <strong>Description:</strong><br/>
                    <p style="white-space: pre-wrap; color: #475569;">${params_mock.metadata.description || 'No description provided.'}</p>
                </div>
            </div>
            You have been assigned to a new task. Please review the details above and begin working when ready.
        `;
        
        console.log('--- Rendered Email Message Body ---');
        console.log(message);
        console.log('------------------------------------\n');
    }
};

async function testNotification() {
    const mockTask = {
        title: 'Complete IMS Audit',
        projectId: 'project123',
        priority: 'high',
        dueDate: new Date('2026-04-01'),
        description: 'Please complete the comprehensive audit of the IMS system.'
    };
    
    const mockUser = {
        _id: 'user123',
        name: 'Prince Admin'
    };
    
    const mockProject = {
        name: 'IMS Platform'
    };

    // Simulate the logic in task.controller.js
    const metadata = { 
        taskName: mockTask.title, 
        projectName: mockProject.name,
        priority: mockTask.priority || 'medium',
        dueDate: mockTask.dueDate ? new Date(mockTask.dueDate).toLocaleDateString() : 'No due date',
        description: mockTask.description || 'No description provided.',
        assignedBy: mockUser.name || 'System'
    };

    await AutomationServiceMock.trigger({
        eventType: 'task_assigned',
        triggeredBy: mockUser._id,
        targetUser: 'asignedUser456',
        relatedItem: { itemId: 'task789', itemModel: 'Task' },
        description: `You were assigned to task: ${mockTask.title}`,
        metadata: metadata
    }, {});
}

testNotification().catch(console.error);
