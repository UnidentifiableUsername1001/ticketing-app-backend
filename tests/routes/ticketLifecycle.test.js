import { vi, beforeEach, expect, it, describe } from 'vitest';
import { seedData } from '../helpers/seed.js';
import { fakeTicket, fakeComment } from '../helpers/fakeDocuments.js';
import { ticket } from '../../models/ticket.js';

vi.mock('../../services/email-notifications/notificationController.js', () => ({
    ticketNotify: vi.fn()
}));

import { ticketNotify } from '../../services/email-notifications/notificationController.js';
import { request } from '../setup.js';

describe('Ticket lifecycle', () => {

    let tenant, adminUser, stdUser;

    beforeEach(async() => {
        vi.clearAllMocks();

        const customRole = 'User';

        tenant = await seedData({
            amount: {
                tenants: 1,
                departments: 2,
                users: 2,
                tickets: 2,
            },
            docOptions: {
                user: {
                    role: customRole
                },
            },
            auth: {
                server: request,
                runAuth: true
            }
        })

        tenant = tenant[0];

        for(const person of tenant.users) {
            if(person.role === 'Admin') {
                adminUser = person;
            }
            if(person.role === customRole) {
                stdUser = person;
            }
        }
    });

    it('creates a ticket and triggers a ticketCreated notification', async () => {

        const newTicket = fakeTicket({
                    user: adminUser,
                    department: tenant.departments[Math.floor(Math.random() * tenant.departments.length)],
                    company: tenant.company,
                }, {
                    description: {
                        mentions: tenant.users.filter((user) => {
                            if(user !== adminUser) return user
                        }).map(({_id}) => _id.toString())
                    },
                    followers: tenant.users.map(({_id}) => _id.toString()) 
                })

        const res = await request
            .post('/api/ticket/create')
            .auth(adminUser.authToken, { type: 'bearer' })
            .send(newTicket);
        
        const savedTicket = await ticket.findById(res.body.id).setOptions({skipTenant: true}).lean();

        Object.keys(newTicket).forEach((key) => {
            expect(Object.keys(savedTicket)).toContain(key)
        });

        tenant.tickets.forEach(({departmentId, ticketNumber}) => {
            if(departmentId.toString() === adminUser.departmentId.toString()) {
                expect(ticketNumber).toBeLessThan(savedTicket.ticketNumber)
            }
        })

        expect(res.status).toBe(201);
        expect(savedTicket.assignedTo).toBeDefined();
        expect(ticketNotify).toHaveBeenCalledTimes(1);
        expect(ticketNotify).toHaveBeenCalledWith(
            expect.objectContaining({
                updateType: 'ticketCreated'
            })
        )
    });
    
    it('does  not notify on an unauthorised update', async () => {

        let ticketToUpdate, otherDeptUserToken;

        const otherDept = tenant.departments.find((dept) => dept._id.toString() !== stdUser.departmentId.toString());
        
        ticketToUpdate = tenant.tickets.find((ticket) => ticket.departmentId.toString() === otherDept._id.toString())

        const res = await request
            .put(`/api/ticket/${ticketToUpdate._id.toString()}/update`)
            .auth(stdUser.authToken, {type: 'bearer'})
            .send({status: 'Closed'});

        expect(res.status).toBe(403);
        expect(ticketNotify).not.toHaveBeenCalled();
    })
})