import { beforeAll, afterAll, afterEach } from 'vitest';
import supertest, { SuperTest, Test } from 'supertest';
import * as db from './database.js';
import { app } from '../app';

let server, request;

beforeAll(async () => {
    await db.connect();
    server = app.listen(0);
    request = supertest(app);
});

afterEach(async () => {
    await db.clearDatabase();
});

afterAll(async () => {
    await db.closeDatabase();
    server.close();
});

export { request };