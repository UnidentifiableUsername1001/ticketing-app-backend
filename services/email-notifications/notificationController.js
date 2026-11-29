import { user } from '../../models/user.js';
import { ticket } from '../../models/ticket.js';
import { transporter } from '../../config/nodemailer.js';
import { notifyStrategy } from './metaConfiguration.js';

// <----- NOTES -----> 
// Use document.findOne on the initiator; selecting firstName, lastName and email (_id always returns);
// Call recipient and buildContent methods using updateType -> if recipient returns a blank array, throw Error
// Concatenate the array of user emails to the following format: 'email1@email.com, email2@email.com ...'
// Instantiate nodemailer's sendMail method, inputing the returned data from buildContent, the concatenated email string array and use Ethereal mail credentials
// Verify this works by incorporating into a single route, once complete, also implement error handling based on the nodemailer docs

async function ticketNotify({ticket, comment, initiator, updateType}) {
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