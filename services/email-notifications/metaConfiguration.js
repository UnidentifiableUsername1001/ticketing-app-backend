import { user } from '../../models/user.js';
import { ticket } from '../../models/ticket.js';
import mongoose from 'mongoose';
import { comments } from '../../models/comments.js';

async function filterInitiator({email=false, mongoId=false}, ticket) {
    
    if(ticket.followers.length < 1) return [];

    let userIds;
    
    if(mongoId) {
        const initiatorId = mongoId.toString();
        userIds = ticket.followers.filter((follower) => follower.toString() !== initiatorId);
    } else {
        userIds = [...ticket.followers];
    }
    
    const query = { _id: { $in: userIds } };
    const emails = await user.distinct('email', query);

    if(email && email.trim() !== '') {
        return emails.filter((item) => item !== email)
    } else {
        return emails
    }
}

const notifyStrategy = {
    "ticketCreated": {
        async sortRecipients({email=false, mongoId=false}) {
            if(email && email.trim() !== '') {
                return [email]
            } else {
                const userEmail = await user.findById(mongoId).select('email -_id');
                return [userEmail.email];
             }    
        },
        buildContent({firstName, lastName}, ticket, comment) {
            return {
                subject: `${ticket.ticketNumber}: ${ticket.title}`,
                text: `Just confirming that we received your request. Updates are on the way!`,
                html: 
                    `
                        <p>Just confirming that we received your request. Updates are on the way!</p><br>
                        <a href="https://wisetickets.co.uk/ticket/${ticket._id}">View request</a>
                    `
            }
        }
    },
    "ticketStatusUpdated": {
        sortRecipients: filterInitiator,
        buildContent({firstName, lastName}, ticket, comment){
            return {
                subject: `${ticket.ticketNumber}: ${ticket.title}`,
                text: `${firstName} ${lastName} updated the status to ${ticket.status}`,
                html: `
                    <p>${firstName} ${lastName} updated the status to ${ticket.status}</p><br>
                    <a href="https://wisetickets.co.uk/ticket/${ticket._id}">View request</a>
                `
            }
            
        }
    },
    "ticketAssigneeUpdated": {
        sortRecipients: filterInitiator,
        buildContent({firstName, lastName}, ticket, comment){
            return {
                subject: `${ticket.ticketNumber}: ${ticket.title}`,
                text: `${firstName} ${lastName} updated the assignee to ${ticket.assignedTo}`,
                html: `
                    <p>${firstName} ${lastName} updated the assignee to ${ticket.assignedTo}</p><br>
                    <a href="https://wisetickets.co.uk/ticket/${ticket._id}">View request</a>
                `
            }
            
        }
    },
    "commentAddedNoTag": {
        sortRecipients: filterInitiator,
        buildContent({firstName, lastName}, ticket, comment){
            return {
                subject: `${ticket.ticketNumber}: ${ticket.title}`,
                text: `${firstName} ${lastName} commented: ${comment.bodyText}`,
                html: `
                    <p>${firstName} ${lastName} commented:</p><br>
                    <hr/>
                    <p>${comment.bodyText}</p>
                    <a href="https://wisetickets.co.uk/ticket/${ticket._id}">View request</a>
                `
            }
        }
    },
    "commentAddedTagged": {
        async sortRecipients({email=false, mongoId=false}, ticket, comment) {
            const recipients = comment.mentions.map((person) => person.toString());
            const query = { _id: { $in: recipients } };
            const emails = await user.distinct('email', query);
            return emails;
        },
        buildContent({firstName, lastName}, ticket, comment){
            return {
                subject: `${ticket.ticketNumber}: ${ticket.title}`,
                text: `${firstName} ${lastName} mentioned you: ${comment.bodyText}`,
                html: `
                    <p>${firstName} ${lastName} mentioned you:</p><br>
                    <hr/>
                    <p>${comment.bodyText}</p>
                    <a href="https://wisetickets.co.uk/ticket/${ticket._id}">View request</a>
                `
            }
        }
    },
    "newFollowerAdded": {
        async sortRecipients({mongoId}, ticket, comment) {
            const recipients = ticket.followers.map((person) => person.toString());
            const query = { _id: { $in: recipients } };
            const emails = await user.distinct('email', query);
            return emails;
        },
        buildContent({firstName, lastName}, ticket, comment) {
            return {
                subject: `${ticket.ticketNumber}: ${ticket.title}`,
                text: `${firstName} ${lastName} added you to this request. You will now receive updates and can add comments to this request.`,
                html: `
                    <p>${firstName} ${lastName} added you to this request. You will now receive updates and can add comments to this request.</p><br>
                    <a href="https://wisetickets.co.uk/ticket/${ticket._id}">View request</a>
                `
            }
        }
    }
};

export {
    notifyStrategy
}