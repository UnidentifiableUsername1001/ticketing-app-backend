import { user } from "../../models/user.js";
import { company } from "../../models/company.js";
import { department } from "../../models/department.js";
import { ticket } from "../../models/ticket.js";
import { fakeCompany, fakeDepartment, fakePerson, fakeTicket, fakeComment } from "./fakeDocuments.js";
/** @import { TicketOptions } from './fakeDocuments.js' */
/** @import { CommentOptions } from './fakeDocuments.js' */
/** @import { UserOptions } from './fakeDocuments.js' */
/** @import { TicketType } from './fakeDocuments.js' */

/**
 * @typedef {Object} AmountOptions
 * @property { number } [tenants=1] - Number of tenants (Companies) to create (min 1, max 4)
 * @property { number } [departments=1] - Number of departments to create (min 1, max 4)
 * @property { number } [users=1] - Number of users to create (min 1, max 4)
 * @property { number } [tickets=0] - Number of tickets to create (null or max 4)
 * @property { number } [comments=0] - Number of comments to create (null or max 4)
 */

/**
 * @typedef {Object} DocOptions
 * @property {TicketType} [department]
 * @property {TicketOptions} [ticket]
 * @property {UserOptions} [user]
 * @property {CommentOptions} [comment]
 */

/**
 * @typedef {Object} BuilderOptions
 * @property {AmountOptions} [amount] Amount of entities to generate
 * @property {boolean} [assertPasswordReset=false] sets requirePasswordReset = true on user documents.
 * @property {'Admin' | 'Manager' | 'User' | null } [setRole=null] Optional role override, otherwise randomly selected.
 * @property {DocOptions} [docOptions] Options to inject custom data into seeded documents
 */

/**
 * @description Seeds test records into the in-memory database. Default return includes 1 company, 1 departmnet and 1 user 
 * @param {BuilderOptions} [options={}]
 * @returns {Promise<Object[]>}
 */

async function seedData(
    options={
        amount: {
            tenants: 1,
            departments: 1,
            users: 1,
            tickets: null,
            comments: null
        },
        docOptions: {
            user: {
                role: null,
                passwordResetRequired: false
            }
        }
    }
) {
    const tenants = []

    const amounts = {}
        
    Object.entries(options.amount).forEach(([key, value]) => {
        let override = null;

        if(key !== 'tickets' && key !== 'comments') {
            value < 1
            ? override = 1
            : null
        }

        value > 4
        ? override = 4
        : null

        const items = Array.from({ length: override ?? value }, ( v, i ) => i);
        amounts[key] = items
    });
        

    for(const tenant of amounts.tenants) {
        
        const finalTenant = {
            company: null,
            departments: [],
            users: [],
            tickets: [],
            comments: [],
        }

        const newCompany = new company(fakeCompany());
            finalTenant.company = await newCompany.save();

            
        // [ DEPT INJECTION ]            
        for(const dept of amounts.departments) {
            const newDepartment = new department({ ...fakeDepartment(options.docOptions.department), companyId: newCompany._id });
                newDepartment.$locals.skipTenant = true
            const saved = await newDepartment.save();
            finalTenant.departments = [].push(saved); 
        }

        const rawUsers = [];

        // [ USER INJECTION ]
        for(const item of amounts.users) {
            if(amounts.user.length === 1) {
                rawUsers.push(fakePerson(
                    {
                        company: finalTenant.company,
                        department: finalTenant.departments[0]
                    },
                    {
                        ...options.docOptions.user,
                        role: options.docOptions.user.role ?? 'Admin'
                    },
                ))

                const newUser = new user(rawUsers[0]);
                    newUser.$locals.skipTenant = true
                    await newUser.save();
                return finalTenant.users.push({...rawUsers[0], _id: newUser._id})
            }

            const randomDepartment = finalTenant.departments.length > 1
                ? finalTenant.departments[Math.floor(Math.random() * finalTenant.departments.length)]
                : finalTenant.departments[0]

            const roleToSet = amounts.users.indexOf(item) === 0
                ? 'Admin'
                : amounts.users.indexOf(item) === 1
                ? options?.docOptions?.user?.role
                : null

            const rawUser = fakePerson({
                company: finalTenant.company,
                department: randomDepartment
            }, {...options.docOptions.user, role: roleToSet});

            const newUser = new user(rawUser);
                newUser.$locals.skipTenant = true
                await newUser.save();

            rawUsers.push({...rawUser, _id: newUser._id});
        };

        finalTenant.users = [...rawUsers]

        if(amounts.tickets) {
            for(const tick of amounts.tickets) {
                const newTicket = new ticket(fakeTicket(
                    {
                        company: finalTenant.company,
                        department: finalTenant.departments[Math.floor(Math.random() * finalTenant.departments.length)],
                        user: finalTenant.users[Math.floor(Math.random() * finalTenant.users.length)]
                    },
                    {
                        ...options.docOptions.ticket
                    }
                ));

                newTicket.$locals.skipTenant = true

                const saved = await newTicket.save();

                finalTenant.tickets.push(saved)
            }
        }

        if(amounts.comments) {
            for(const comm of amounts.comments) {
                const newComment = new ticket(fakeComment(
                    {
                        company: finalTenant.company,
                        ticket: finalTenant.tickets[Math.floor(Math.random() * finalTenant.tickets.length)]
                    },
                    {
                        ...options.docOptions.comment
                    }
                ));

                newComment.$locals.skipTenant = true

                const saved = await newComment.save();

                finalTenant.comments.push(saved)
            }
        }
        tenants.push(finalTenant)
    }

    return tenants;
}

export {
    seedData
}