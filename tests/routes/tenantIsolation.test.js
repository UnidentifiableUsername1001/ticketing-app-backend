import { seedData } from '../helpers/seed';
import jwt from 'jsonwebtoken';
import { beforeEach, describe, expect, it } from 'vitest';
import { request } from '../setup';
import { ticket } from "../../models/ticket";
import { department } from "../../models/department";

const JWT_SECRET = process.env.JWT_SECRET;

describe('Test Tenant Isolation', () => {
    let tenants;

    beforeEach(async () => {

        tenants = await seedData({
            amount: {
                tenants: 3,
                departments: 2,
                users: 4,
                tickets: 3,
                comments: 3
            },
            docOptions: {
                user: {
                    role: 'User'
                }
            }
        })

        tenants.authTokens = [];

        for(const comp of tenants) {

            const index = tenants.indexOf(comp);

            const adminUser = () => {
                for(let i = 0; i < comp.users.length; i++) {
                    if(comp.users[i].role === 'Admin') return comp.users[i]
                }
            }

            const auth = await request.post('/api/auth/login').send({
                email: adminUser().email,
                password: adminUser().password
            });

            tenants[index].authToken = {
                userId: adminUser()._id,
                token: auth.body.authToken
            }
        }
    })
    describe('Test /api/ticket/', () => {
        it('returns only their own tenants tickets', async () => {
            const tenantA = tenants[0];

            const res = await request.get('/api/ticket/').auth(tenantA.authToken.token, {type: 'bearer'});
                expect(res.status).toBe(200);
                
            const { message, ticketArray } = res.body;
                expect(ticketArray).toBeTypeOf('object');
            
            ticketArray.forEach((ticket) => {
                expect(ticket.companyId.toString()).toBe(tenantA.company._id.toString());

                Object.keys(tenantA.tickets[0].toObject()).forEach((key) => {
                    expect(Object.keys(ticket).includes(key)).toBeTruthy()
                })
            })
            
        })
    });
    describe('Test /api/ticket/:id/*', () => {
        it('All routes return 404 (expect getComments) and message if non-existent or queried cross Tenant', async () => {
            const tenantA = tenants[0];
            const tenantB = tenants[1];
            const uriPrefix = `/api/ticket/${tenantB.tickets[0]._id}`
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
                return request[item.method](item.uri).auth(tenantA.authToken.token, {type: 'bearer'});
            }))

            response.forEach((res) => {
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
    describe('Test /api/users/:id/*', () => {
        it('All routes return 404 & message', async () => {
            const tenantA = tenants[0];
            const tenantB = tenants[1];
            const uriPrefix = `/api/users/${tenantB.users[0]._id}`
            const params = [
                {
                    uri: `${uriPrefix}/update-user`,
                    method: 'put'
                },
                {
                    uri: `${uriPrefix}/delete`,
                    method: 'delete'
                },
                {
                    uri: `${uriPrefix}`,
                    method: 'get'
                },
            ]

            const response = await Promise.all(params.map((item) => {
                return request[item.method](item.uri).auth(tenantA.authToken.token, {type: 'bearer'});
            }))
            response.forEach((res) => {
                expect(res.status).toBe(404);
                expect(res.body.message).toBeDefined();
                expect(Object.keys(res.body).length).toEqual(1);           
            })
        })
    })
    describe('Test /api/departments/:id/*', () => {
        it('All routes return 404 & message', async () => {
            const tenantA = tenants[0];
            const tenantB = tenants[1];
            const uriPrefix = `/api/department/${tenantB.departments[0]._id}`
            const params = [
                {
                    uri: `${uriPrefix}/edit-department`,
                    method: 'put'
                },
                {
                    uri: `${uriPrefix}`,
                    method: 'get'
                },
            ]

            const response = await Promise.all(params.map((item) => {
                return request[item.method](item.uri).auth(tenantA.authToken.token, {type: 'bearer'});
            }))
            response.forEach((res) => {
                expect(res.status).toBe(404);
                expect(res.body.message).toBeDefined();
                expect(Object.keys(res.body).length).toEqual(1);           
            })
        })
    })
})