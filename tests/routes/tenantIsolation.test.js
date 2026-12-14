import { seedOneOfEach } from "../helpers/seed";
import jwt from 'jsonwebtoken';
import { beforeEach, describe, expect, it } from 'vitest';
import { request } from '../setup';
import { faker } from "@faker-js/faker";
import { ticket } from "../../models/ticket";

const JWT_SECRET = process.env.JWT_SECRET;

describe('Test Tenant Isolation', () => {
    describe('Test /api/ticket/', () => {
        const tenants = {
            tenantA: null,
            tenantB: null
        };
        beforeEach(async () => {
            const oneTicket = ({user, department, company}) => {
                return {
                    title: faker.lorem.words(5),
                    description: {
                        bodyText: faker.lorem.words(15)
                    },
                    ticketType: 'General Enquiry',
                    status: 'Open',
                    createdBy: user._id,
                    companyId: company._id,
                    departmentId: department._id
                }
            }

            for(const prop in tenants) {
                
                const seedData = await seedOneOfEach({setRole: 'Admin', assertPasswordReset: false});
                seedData.ticket = oneTicket(seedData);

                const newTicket = new ticket(seedData.ticket);
                    newTicket.$locals.skipTenant = true
                    await newTicket.save();
                seedData.ticket = {
                    ...seedData.ticket,
                    _id: newTicket._id
                };

                const auth = await request.post('/api/auth/login').send({
                    email: seedData.user.email,
                    password: seedData.user.password
                });

                seedData.authToken = auth.body.authToken;

                tenants[prop] = seedData
            }
        })

        it('returns only their own tenants tickets', async () => {
            const { tenantA, tenantB } = tenants;

            const res = await request.get('/api/ticket/').auth(tenantA.authToken, {type: 'bearer'});
                expect(res.status).toBe(200);
                
            const { message, ticketArray } = res.body;

            ticketArray.forEach((ticket) => {
                expect(ticket.companyId.toString()).toBe(tenantA.company._id.toString())
            })
            expect(ticketArray).toBeTypeOf('object');
        })
    })
})