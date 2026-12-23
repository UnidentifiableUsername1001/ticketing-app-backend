import { user } from "../../models/user.js";
import { company } from "../../models/company.js";
import { department } from "../../models/department.js";
import { ticket } from "../../models/ticket.js";
import { hash } from "bcryptjs";
import { fakeCompany, fakeDepartment, fakePerson, fakeTicket, fakeComment } from "./fakeDocuments.js";
import { comments } from "../../models/comments.js";
/** @import { TicketOptions } from './fakeDocuments.js' */
/** @import { CommentOptions } from './fakeDocuments.js' */
/** @import { UserOptions } from './fakeDocuments.js' */
/** @import { TicketType } from './fakeDocuments.js' */

/**
 * @typedef {Object} AmountOptions
 * @property { number } [tenants=1] - Number of tenants (Companies) to create (min 1, max 2)
 * @property { number } [departments=1] - Number of departments to create (min 1, max 2)
 * @property { number } [users=1] - Number of users to create (min 1, max 2)
 * @property { number } [tickets=0] - Number of tickets to create (null or max 2)
 * @property { number } [comments=0] - Number of comments to create (null or max 2)
 */

/**
 * @typedef {Object} DocOptions
 * @property {TicketType} [department]
 * @property {TicketOptions} [ticket]
 * @property {UserOptions} [user]
 * @property {CommentOptions} [comment]
 */

/**
 * @typedef {Object} Auth
 * @property {Object} server The supertest instance
 * @property {boolean} runAuth Boolean flag that triggers auth flow for all seeded users and return it to tenants.users[i].authToken
 */

/**
 * @typedef {Object} BuilderOptions
 * @property {AmountOptions} [amount] Amount of entities to generate
 * @property {Auth} [auth] Initiate auth flow and provide supertest instance
 * @property {DocOptions} [docOptions] Options to inject custom data into seeded documents
 */

/**
 * @description Seeds test records into the in-memory database. Default return includes 1 company, 1 departmnet and 1 user 
 * @param {BuilderOptions} [options={}] 
 * @returns {Promise<Object[]>}
 */

async function seedData({amount = {}, docOptions = {}, auth = {}} = {}) {

    const defaultAmounts = {
        tenants: 1,
        departments: 1,
        users: 1,
        tickets: null,
        comments: null
    }
    
    const mergedAmounts = {
        ...defaultAmounts,
        ...amount
    }

    const tenants = []

    const amounts = {}
        
    Object.entries(mergedAmounts).forEach(([key, value]) => {
        let override = null;

        if(key !== 'tickets' && key !== 'comments') {
            value < 1
            ? override = 1
            : null
        }

        value > 2
        ? override = 2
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
            authTokens: []
        }

        const newCompany = new company(fakeCompany());
            finalTenant.company = await newCompany.save();

        // [ DEPT INJECTION ]            
        for(const dept of amounts.departments) {
            const newDepartment = new department({ ...fakeDepartment(docOptions?.department ?? null), companyId: newCompany._id });
                newDepartment.$locals.skipTenant = true
            const savedDept = await newDepartment.save();
            finalTenant.departments.push(savedDept);
            
            const deptUsers = [];
            const deptTickets = []

            // [ USER INJECTION ]
            for(const item of amounts.users) {

                const hashedPass = (pass) => hash(pass, 10)

                const roleToSet = amounts.users.indexOf(item) === 0
                    ? 'Admin'
                    : amounts.users.indexOf(item) === 1
                    ? docOptions?.user?.role
                    : null

                const rawUser = fakePerson({
                    company: finalTenant.company,
                    department: savedDept._id
                }, {...docOptions?.user, role: roleToSet});

                const newUser = new user({...rawUser, password: await hashedPass(rawUser.password)});
                    newUser.$locals.skipTenant = true
                    await newUser.save();

                let authToken;

                if(auth.runAuth) {
                    const response = await auth.server.post('/api/auth/login').send({
                        email: rawUser.email,
                        password: rawUser.password
                    });

                    authToken = response.body.authToken
                }

                    deptUsers.push({ ...rawUser, _id: newUser._id, authToken });
                    finalTenant.users.push({ ...rawUser, _id: newUser._id, authToken });
                
            };

            

            // [ TICKET INJECTION ]
            if(amounts.tickets) {
                for(const tick of amounts.tickets) {
                    const newTicket = new ticket(fakeTicket(
                        {
                            company: finalTenant.company,
                            department: savedDept._id,
                            user: deptUsers[Math.floor(Math.random() * deptUsers.length)]
                        },
                        {
                            ...docOptions?.ticket
                        }
                    ));

                    newTicket.$locals.skipTenant = true

                    const savedTicket = await newTicket.save();

                    finalTenant.tickets.push(savedTicket);
                    deptTickets.push(savedTicket);
                }
            }

            // [ COMMENT INJECTION ]
            if(amounts.comments) {
                for(const comm of amounts.comments) {
                    const newComment = new comments(fakeComment(
                        {
                            company: finalTenant.company,
                            ticket: deptTickets[Math.floor(Math.random() * deptTickets.length)],
                            user: deptUsers[Math.floor(Math.random() * deptUsers.length)]
                        },
                        {
                            ...docOptions?.comment
                        }
                    ));

                    newComment.$locals.skipTenant = true

                    const saved = await newComment.save();

                    finalTenant.comments.push(saved)
                }
            }
        }
        tenants.push(finalTenant)
    }

    return tenants;
}

const findAdminToken = (users, roleToFind) => {
    let foundAdmin;
    users.forEach(({role, authToken}) => {
        if(role === roleToFind) return foundAdmin = authToken;
    })
    return foundAdmin;
}

export {
    seedData,
    findAdminToken
}