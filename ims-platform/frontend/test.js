const l = require('lucide-react');
const icons = [
    'Plus', 'Search', 'Filter', 'MoreVertical',
    'MessageSquare', 'Phone', 'Mail', 'Clock',
    'ChevronRight', 'DollarSign', 'User',
    'KanbanSquare', 'List', 'TrendingUp', 'Activity', 'Star'
];
icons.forEach(i => {
    if (!l[i]) console.log(i + ' IS UNDEFINED');
});
console.log('Done checking icons.');
