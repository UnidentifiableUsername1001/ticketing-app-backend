import { describe, expect, it } from 'vitest';
import { request } from '../setup';
import { faker } from '@faker-js/faker';
import { user } from '../../models/user';
import { seedData } from '../helpers/seed';
import jwt from 'jsonwebtoken'
import { department } from '../../models/department';
import { passwordReset } from '../../controllers/auth/authController';

const JWT_SECRET = process.env.JWT_SECRET;

describe('Test auth routes', () => {
    describe('Test /api/auth/login', () => {
        it('returns validation error & status 400 ', async () => {
            const testData = {
                email: "notEmail",
                password: "12"
            };
            const res = await request.post('/api/auth/login').send(testData);
            expect(res.status).toBe(400);
            expect(res.body.error).toBeTypeOf('object');
            expect(res.body.authToken).toBeUndefined()
        })

        it('returns 404 & message on incorrect email', async () => {
            const testData = {
                email: faker.internet.email(),
                password: "HardPass12!"
            };
            const res = await request.post('/api/auth/login').send(testData)
            expect(res.status).toBe(404);
            expect(res.body.message).toBeDefined();
            expect(res.body.authToken).toBeUndefined()
        })

        it('returns 400 & message on incorrect password', async () => {
            const documents = await seedData();
            const res = await request.post('/api/auth/login').send({
                email: documents[0].users[0].email,
                password: 'SomeFakePass12!'
            });
            expect(res.status).toBe(400);
            expect(res.body.message).toBeDefined();
            expect(res.body.authToken).toBeUndefined()
        })

        it('returns 200 & jwt on login', async () => {
            const documents = await seedData();
            const res = await request.post('/api/auth/login').send({
                email: documents[0].users[0].email,
                password: documents[0].users[0].password
            });

            const decoded = jwt.verify(res.body.authToken, JWT_SECRET);
            const { id, companyId, department, scope, role } = decoded.user;
            const objectToMatch = {
                id: documents[0].users[0]._id.toString(),
                department: documents[0].users[0].departmentId.toString(),
                companyId: documents[0].users[0].companyId.toString(),
                scope: 'user_scope',
                role: documents[0].users[0].role,
            }      
            expect(res.body.email).toBeDefined();
            expect(res.body.authToken).toBeTypeOf('string');
            expect(id && department && companyId && role && scope).toBeDefined();
            expect(decoded.user).toMatchObject(objectToMatch);
        })

        it('returns 200 & reset only jwt if passwordResetRequired = true', async () => {
            const documents = await seedData({docOptions: {user: { passwordResetRequired: true }}});
            const res = await request.post('/api/auth/login').send({
                email: documents[0].users[0].email,
                password: documents[0].users[0].password
            });
            const decoded = jwt.verify(res.body.authToken, JWT_SECRET);
            const { id, scope } = decoded.user;
            expect(res.body.authToken).toBeTypeOf('string');
            expect(id && scope).toBeDefined();
            expect(decoded.companyId && decoded.department && decoded.role).toBeUndefined();
            expect(decoded.user).toMatchObject({id: documents[0].users[0]._id.toString(), scope: 'password_reset_only'})
        })

        it('returns 200 & reset only jwt if voluntaryReset = true', async () => {
            const documents = await seedData();
            const res = await request.post('/api/auth/login').send({
                email: documents[0].users[0].email,
                password: documents[0].users[0].password,
                voluntaryReset: true
            });
            const decoded = jwt.verify(res.body.authToken, JWT_SECRET);
            const { id, scope } = decoded.user;
            expect(res.body.authToken).toBeTypeOf('string');
            expect(id && scope).toBeDefined();
            Object.keys(decoded.user).forEach(([key]) => {
                expect(decoded.user[key]).toBeUndefined();
            })
            expect(decoded.user).toMatchObject({id: documents[0].users[0]._id.toString(), scope: 'password_reset_only'})
        })
    })
})