import { seedOneOfEach } from "../helpers/seed";
import jwt from 'jsonwebtoken';
import { beforeEach, describe, expect, it } from 'vitest';
import { request } from '../setup';
import { faker } from "@faker-js/faker";
import { ticket } from "../../models/ticket";
import { department } from "../../models/department";

const JWT_SECRET = process.env.JWT_SECRET;

describe('Test Tenant Isolation', () => {
    const tenants = {
            tenantA: null,
            tenantB: null,
            tenantC: null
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

            let seedData;

            if(prop === 'tenantC') {
                seedData = await seedOneOfEach({setRole: 'User', assertPasswordReset: false});
            } else {
                seedData = await seedOneOfEach({setRole: 'Admin', assertPasswordReset: false});
            }
            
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
    describe('Test /api/ticket/', () => {
        it('returns only their own tenants tickets', async () => {
            const { tenantA, tenantB } = tenants;

            const res = await request.get('/api/ticket/').auth(tenantA.authToken, {type: 'bearer'});
                expect(res.status).toBe(200);
                
            const { message, ticketArray } = res.body;
                expect(ticketArray).toBeTypeOf('object');
            
            ticketArray.forEach((ticket) => {
                expect(ticket.companyId.toString()).toBe(tenantA.company._id.toString());

                Object.keys(tenantA.ticket).forEach((key) => {
                    expect(Object.keys(ticket).includes(key)).toBeTruthy()
                })
            })
            
        })
    });
    describe('Test /api/ticket/:id', () => {
        it('returns 404 and message if non-existent', async () => {
            const { tenantA, tenantB } = tenants;
            const res = await request.get(`/api/ticket/${tenantB.ticket._id}`).auth(tenantA.authToken, {type: 'bearer'});
                expect(res.status).toBe(404);
                expect(res.body.message).toBeDefined();
                expect(Object.keys(res.body).length).toEqual(1);
        });

        it('returns 200 and the ticket document', async () => {
            const { tenantA, tenantB } = tenants;
            const res = await request.get(`/api/ticket/${tenantA.ticket._id}`).auth(tenantA.authToken, {type: 'bearer'});
                expect(res.status).toBe(200);
                expect(res.body).toBeDefined();
                Object.keys(tenantA.ticket).forEach((key) => {
                    expect(Object.keys(res.body).includes(key)).toBeTruthy();
                })
        })
    });
    describe('Test /api/ticket/:id*/*', () => {
        it('All routes return 404 and message if non-existent or cross Tenant', async () => {
            const { tenantA, tenantB } = tenants;
            const uriPrefix = `/api/ticket/${tenantB.ticket._id}`
            const params = [
                {
                    uri: `${uriPrefix}/update`,
                    method: 'put'
                },
                {
                    uri: `${uriPrefix}/get-comments`,
                    method: 'get'
                },
                {
                    uri: `${uriPrefix}/add-comment`,
                    method: 'post'
                },
                {
                    uri: `${uriPrefix}/follow`,
                    method: 'put'
                },
                {
                    uri: `${uriPrefix}`,
                    method: 'get'
                },
            ]

            const response = await Promise.all(params.map((item) => {
                return request[item.method](item.uri).auth(tenantA.authToken, {type: 'bearer'});
            }))
            response.forEach(async (res) => {
                if(res.status === 200) {
                    expect(res.body.results.length).toEqual(0)
                } else {    
                    expect(res.status).toBe(404);
                    expect(res.body.message).toBeDefined();
                    expect(Object.keys(res.body).length).toEqual(1);
                }                
            })
        })
    })
})