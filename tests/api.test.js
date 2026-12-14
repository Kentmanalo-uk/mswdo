const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const express = require('express');
const { createApiRouter, DEFAULT_OFFICE } = require('../api/router');

function startTestServer(mockDb) {
  const app = express();
  app.use('/api', createApiRouter(mockDb));
  return new Promise((resolve) => {
    const server = app.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      resolve({
        baseUrl: `http://127.0.0.1:${port}`,
        close: () => new Promise((r) => server.close(r)),
      });
    });
  });
}

describe('Express /api router', () => {
  it('GET /api/health reports connected when DB responds', async () => {
    const mockDb = {
      query: async () => [[{ 1: 1 }]],
      execute: async () => [[]],
    };
    const srv = await startTestServer(mockDb);
    try {
      const res = await fetch(`${srv.baseUrl}/api/health`);
      const body = await res.json();
      assert.equal(res.status, 200);
      assert.equal(body.status, 'ok');
      assert.equal(body.database, 'connected');
    } finally {
      await srv.close();
    }
  });

  it('GET /api/services, /api/announcements, and /api/office-profile return JSON data', async () => {
    const mockDb = {
      query: async (sql) => {
        if (sql.includes('system_settings')) {
          return [[{ settings: JSON.stringify({ office: { name: 'MSWDO Victoria' } }) }]];
        }
        if (sql.includes('FROM services')) {
          return [[{ id: 1, service_name: 'Medical Aid', is_active: 1 }]];
        }
        if (sql.includes('FROM announcements')) {
          return [[{ id: 2, title: 'Advisory', content: 'Open', is_published: 1 }]];
        }
        return [[]];
      },
      execute: async () => [[]],
    };
    const srv = await startTestServer(mockDb);
    try {
      const [profileRes, servicesRes, annRes] = await Promise.all([
        fetch(`${srv.baseUrl}/api/office-profile`),
        fetch(`${srv.baseUrl}/api/services`),
        fetch(`${srv.baseUrl}/api/announcements`),
      ]);
      const profile = await profileRes.json();
      const services = await servicesRes.json();
      const announcements = await annRes.json();

      assert.equal(profileRes.status, 200);
      assert.equal(profile.data.name, 'MSWDO Victoria');

      assert.equal(servicesRes.status, 200);
      assert.equal(services.data.length, 1);
      assert.equal(services.data[0].service_name, 'Medical Aid');

      assert.equal(annRes.status, 200);
      assert.equal(announcements.data.length, 1);
      assert.equal(announcements.data[0].title, 'Advisory');
    } finally {
      await srv.close();
    }
  });

  it('returns safe JSON responses when database is unreachable', async () => {
    const mockDb = {
      query: async () => {
        throw new Error('ECONNREFUSED');
      },
      execute: async () => {
        throw new Error('ECONNREFUSED');
      },
    };
    const srv = await startTestServer(mockDb);
    try {
      const [healthRes, profileRes, servicesRes, annRes] = await Promise.all([
        fetch(`${srv.baseUrl}/api/health`),
        fetch(`${srv.baseUrl}/api/office-profile`),
        fetch(`${srv.baseUrl}/api/services`),
        fetch(`${srv.baseUrl}/api/announcements`),
      ]);

      assert.equal(healthRes.status, 503);
      assert.equal(profileRes.status, 200);
      assert.equal((await profileRes.json()).data.name, DEFAULT_OFFICE.name);

      assert.equal(servicesRes.status, 503);
      assert.deepEqual((await servicesRes.json()).data, []);

      assert.equal(annRes.status, 503);
      assert.deepEqual((await annRes.json()).data, []);
    } finally {
      await srv.close();
    }
  });

  it('POST /api/client/register validates input and creates user + token', async () => {
    const insertedUsers = [];
    const mockDb = {
      query: async () => [[]],
      execute: async (sql, params) => {
        if (sql.includes('SELECT id FROM users')) {
          return [[]];
        }
        if (sql.includes('INSERT INTO users')) {
          insertedUsers.push({
            id: 42,
            name: params[0],
            email: params[1],
            role: 'client',
            is_active: 1,
          });
          return [{ insertId: 42 }];
        }
        if (sql.includes('SELECT * FROM users WHERE id')) {
          return [insertedUsers];
        }
        if (sql.includes('INSERT INTO personal_access_tokens')) {
          return [{ insertId: 7 }];
        }
        return [[]];
      },
    };
    const srv = await startTestServer(mockDb);
    try {
      const badRes = await fetch(`${srv.baseUrl}/api/client/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
      assert.equal(badRes.status, 422);

      const okRes = await fetch(`${srv.baseUrl}/api/client/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: 'Jane Doe',
          email: 'jane@example.com',
          password: 'password123',
          password_confirmation: 'password123',
        }),
      });
      const okBody = await okRes.json();
      assert.equal(okRes.status, 201);
      assert.equal(okBody.success, true);
      assert.equal(okBody.data.user.email, 'jane@example.com');
      assert.ok(okBody.data.token.startsWith('7|'));
    } finally {
      await srv.close();
    }
  });
});
