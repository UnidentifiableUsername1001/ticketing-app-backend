import { seedData, findAdminToken } from "../helpers/seed";
import { describe, expect, it, beforeEach } from "vitest";
import { request } from "../setup";

describe('Test Role Based Access control', () => {
    let tenants;
    beforeEach(async () => {
        tenants = await seedData({
            amount: {
                tenants: 1,
                departments: 1,
                users: 2,
                tickets: 3,
                comments: 3
            },
            docOptions: {
                user: {
                    role: 'User'
                }
            },
            auth: {
                server: request,
                runAuth: true
            }
        })
    });
    describe('/api/user/*', () => {
        it('returns 403 if access prohibited for user role', async () => {
            const tenantA = tenants[0];

            const uriPrefix = `/api/users/${tenantA.users[0]._id}`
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
                    uri: `/api/users/new-user`,
                    method: 'post'
                },
            ]

            const response = await Promise.all(params.map((item) => {
                return request[item.method](item.uri).auth(tenantA.users[1].authToken, {type: 'bearer'});
            }));

            response.forEach((res) => {
                expect(res.status).toBe(403);
                expect(res.body.message).toBeDefined();
                expect(Object.keys(res.body).length).toEqual(1);              
            })
        })
    })
    describe('Test /api/departments/*', () => {
            it('All routes return 404 & message', async () => {
                const tenantA = tenants[0];
                const params = [
                    {
                        uri: `/api/department/${tenantA.departments[0]._id}/edit-department`,
                        method: 'put'
                    },
                    {
                        uri: `/api/department/new-department`,
                        method: 'post'
                    },
                ]
    
                const response = await Promise.all(params.map((item) => {
                    return request[item.method](item.uri).auth(tenantA.users[1].authToken, {type: 'bearer'});
                }))
                response.forEach((res) => {
                    expect(res.status).toBe(403);
                    expect(res.body.message).toBeDefined();
                    expect(Object.keys(res.body).length).toEqual(1);           
                })
            })
        })
})