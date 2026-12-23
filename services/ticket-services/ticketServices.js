import { user } from '../../models/user.js';
import { department } from '../../models/department.js';
import { ticket } from '../../models/ticket.js';
import mongoose from 'mongoose';

async function ticketAssignment (deptId) {
    try {

        const dept = await department.findOne({_id: deptId});
        const usersInDept = await user.find({departmentId: deptId});

        if (usersInDept.length === 0 || dept == null) return null;

        if (dept.config.assignmentStrategy == 'Load Balance') {
        
            const result = await ticket.aggregate([
                {$match: {departmentId: dept._id, status: {$ne: 'Closed'}, assignedTo: { $in: usersInDept.map((u) => u._id) } } },
                {$group: { _id: "$assignedTo", activeTicketCount: { $sum: 1 } } },
                { $sort: {activeTicketCount: 1 } },
                { $limit: usersInDept.length}
            ]);

           const mappedResult = result.map(({ _id }) => _id.toString());

            for (let i = 0; i < usersInDept.length; i++) {
                const userId = usersInDept[i]._id.toString();
                if (!mappedResult.includes(userId)) {
                    return userId;
                }
            }

            return result[0]._id.toString();
        }
    } catch (e) {
        console.log(e);
    }
};

export {
    ticketAssignment
};