import { user } from '../../models/user.js';
import { ticket } from '../../models/ticket.js';
import { transporter } from '../../config/nodemailer.js';
import { notifyStrategy } from './metaConfiguration.js';

async function ticketNotify({ticket, comment, initiator, updateType}) {
    
    if(ticket.companyId.toString() === process.env.DEMO_ADMIN_COMPANY_ID) return;

    try {
        const initiatorName = await user.findOne({_id: initiator.mongoId}).select('firstName lastName');
            if(!initiatorName) throw new Error(`User with _id - ${initiator} - was not found`);
        
        const recipients = await notifyStrategy[updateType].sortRecipients(initiator, ticket, comment);
            if(Array.isArray(recipients) && recipients.length === 0) return;
        
        console.log(recipients)

        const { subject, text, html } = await notifyStrategy[updateType].buildContent(initiatorName, ticket, comment);
        const missingEmailData = !subject || !text || !html || subject.trim() === '' || text.trim() === '' || html.trim() === '';
            if(missingEmailData) {
                const data = JSON.stringify({name: initiatorName ?? 'No data', ticket: ticket ?? 'No data', comment: comment ?? 'No data'})
                throw new Error(`
                    The provided data or update-type was unable to return valid email content. Update-type: ${updateType} 
                    | Data: ${data}
                `)
            };

        const concatenateEmails = () => {
            const comma = ", ";
            let concatEmails = recipients[0];

            for (let i = 1; i < recipients.length; i++) {
                concatEmails = concatEmails.concat(comma, recipients[i]);
            };
            return concatEmails;
        };

        console.log(concatenateEmails());

        const info = await transporter.sendMail({
            from: '"WiseTicket Notifications" <no-reply@wisetickets.co.uk>',
            to: concatenateEmails(),
            subject: subject,
            text: text,
            html: html,
        });

        console.log("Email sent!")

    } catch (e) {
        // Placeholder
        console.error(`Error sending email: ${e.message ?? e}`);
    }  
};

export {
    ticketNotify,
}