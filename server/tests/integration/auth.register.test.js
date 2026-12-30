const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const bcrypt = require("bcryptjs");

const env = require("../../src/config/env");

const User = require("../../src/models/User");
const UserPreference = require("../../src/models/UserPreference");
const Session = require("../../src/models/Session");

const { hashRefreshToken } = require("../../src/utils/tokens");

const { setupIntegration } = require("../../test-support/integration");

let integration;

const TEST_PASSWORD = "RafeeqSecurePassword123!";

const createRegistrationPayload = (overrides = {}) => ({
  name: "Test User",
  email: "test.user@example.com",
  password: TEST_PASSWORD,
  ...overrides,
});

const resetDatabase = async () => {
  await integration.resetDatabase();
};

const register = async (payload, origin = env.clientUrl) => {
  const headers = {
    "Content-Type": "application/json",
  };

  if (origin !== null) {
    headers.Origin = origin;
  }

  return fetch(`${integration.baseUrl}/api/auth/register`, {
    method: "POST",
    headers,
    body: JSON.stringify(payload),
  });
};

const getCookies = (response) => response.headers.getSetCookie();

const getCookieValue = (cookies, cookieName) => {
  const cookie = cookies.find((item) => item.startsWith(`${cookieName}=`));

  assert.ok(cookie, `${cookieName} cookie should exist.`);

  return cookie.split(";")[0].slice(cookieName.length + 1);
};

// Initialize the real application and disposable test database.
before(async () => {
  integration = await setupIntegration();
});

// Close the HTTP server and database connection.
after(async () => {
  await integration?.close();
});

test("Registration integration tests", async (t) => {
  await t.test(
    "Creates a user, preferences, session, and secure cookies",
    async () => {
      await resetDatabase();

      const payload = createRegistrationPayload({
        name: "  Test User  ",
        email: "  TEST.USER@EXAMPLE.COM  ",
      });

      const response = await register(payload);

      assert.equal(response.status, 201);

      const body = await response.json();

      assert.equal(body.success, true);

      assert.equal(
        body.message,
        "Your Rafeeq account was created successfully.",
      );

      // Verify normalized and serialized user information.
      assert.ok(body.data.user.id);

      assert.equal(body.data.user.name, "Test User");

      assert.equal(body.data.user.email, "test.user@example.com");

      assert.ok(body.data.user.createdAt);

      assert.equal(body.data.user.passwordHash, undefined);

      assert.equal(body.data.accessToken, undefined);

      assert.equal(body.data.refreshToken, undefined);

      // Verify the actual database user.
      const user = await User.findById(body.data.user.id).select(
        "+passwordHash",
      );

      assert.ok(user);

      assert.equal(user.name, "Test User");

      assert.equal(user.email, "test.user@example.com");

      assert.ok(user.passwordHash);

      assert.notEqual(user.passwordHash, TEST_PASSWORD);

      assert.equal(
        await bcrypt.compare(TEST_PASSWORD, user.passwordHash),
        true,
      );

      assert.equal(await User.countDocuments(), 1);

      // Verify default preferences.
      const preferences = await UserPreference.findOne({
        user: user._id,
      });

      assert.ok(preferences);

      assert.equal(preferences.language, "en");

      assert.equal(preferences.timezone, "UTC");

      assert.equal(preferences.theme, "system");

      assert.deepEqual(preferences.notifications.toObject(), {
        enabled: true,
        morningReminder: true,
        eveningReminder: true,
        unfinishedActivityReminder: true,
      });

      assert.equal(await UserPreference.countDocuments(), 1);

      // Verify the authentication session.
      const session = await Session.findOne({
        user: user._id,
      }).select("+tokenHash");

      assert.ok(session);

      assert.equal(session.revokedAt, null);

      assert.ok(session.tokenHash);

      assert.match(session.tokenHash, /^[a-f0-9]{64}$/);

      assert.ok(session.expiresAt > new Date());

      assert.ok(session.absoluteExpiresAt > session.expiresAt);

      assert.equal(await Session.countDocuments(), 1);

      // Verify authentication cookies.
      const cookies = getCookies(response);

      assert.equal(cookies.length, 2);

      const accessCookie = cookies.find((cookie) =>
        cookie.startsWith("rafeeq_access="),
      );

      const refreshCookie = cookies.find((cookie) =>
        cookie.startsWith("rafeeq_refresh="),
      );

      assert.ok(accessCookie);

      assert.ok(refreshCookie);

      const accessToken = getCookieValue(cookies, "rafeeq_access");

      const refreshToken = getCookieValue(cookies, "rafeeq_refresh");

      assert.ok(accessToken.length > 0);

      assert.match(refreshToken, /^[A-Za-z0-9_-]{43}$/);

      // Verify that MongoDB stores only the refresh-token hash.
      assert.equal(session.tokenHash, hashRefreshToken(refreshToken));

      for (const cookie of cookies) {
        assert.match(cookie, /HttpOnly/i);

        assert.match(cookie, /SameSite=Lax/i);

        assert.match(cookie, /Path=\//i);

        if (env.nodeEnv === "production") {
          assert.match(cookie, /;\s*Secure/i);
        } else {
          assert.doesNotMatch(cookie, /;\s*Secure/i);
        }
      }

      assert.match(accessCookie, /Max-Age=900/i);

      assert.match(refreshCookie, /Max-Age=604800/i);
    },
  );

  await t.test(
    "Rejects duplicate email registration without creating extra records",
    async () => {
      await resetDatabase();

      const payload = createRegistrationPayload();

      const firstResponse = await register(payload);

      assert.equal(firstResponse.status, 201);

      const duplicateResponse = await register(payload);

      assert.equal(duplicateResponse.status, 409);

      const body = await duplicateResponse.json();

      assert.equal(body.success, false);

      assert.match(body.message, /email already exists/i);

      assert.equal(await User.countDocuments(), 1);

      assert.equal(await UserPreference.countDocuments(), 1);

      assert.equal(await Session.countDocuments(), 1);
    },
  );

  await t.test("Rejects invalid email addresses", async () => {
    await resetDatabase();

    const response = await register(
      createRegistrationPayload({
        email: "invalid-email",
      }),
    );

    assert.equal(response.status, 400);

    const body = await response.json();

    assert.equal(body.success, false);

    assert.equal(await User.countDocuments(), 0);

    assert.equal(await UserPreference.countDocuments(), 0);

    assert.equal(await Session.countDocuments(), 0);
  });

  await t.test("Rejects passwords shorter than eight characters", async () => {
    await resetDatabase();

    const response = await register(
      createRegistrationPayload({
        password: "short",
      }),
    );

    assert.equal(response.status, 400);

    const body = await response.json();

    assert.equal(body.success, false);

    assert.equal(await User.countDocuments(), 0);

    assert.equal(await UserPreference.countDocuments(), 0);

    assert.equal(await Session.countDocuments(), 0);
  });

  await t.test(
    "Rejects registration requests without an Origin header",
    async () => {
      await resetDatabase();

      const response = await register(createRegistrationPayload(), null);

      assert.equal(response.status, 403);

      const body = await response.json();

      assert.equal(body.success, false);

      assert.equal(body.message, "Request origin is not allowed.");

      assert.equal(await User.countDocuments(), 0);

      assert.equal(await UserPreference.countDocuments(), 0);

      assert.equal(await Session.countDocuments(), 0);
    },
  );

  await t.test(
    "Rejects registration requests from an unauthorized origin",
    async () => {
      await resetDatabase();

      const response = await register(
        createRegistrationPayload(),
        "https://malicious.example.com",
      );

      assert.equal(response.status, 403);

      const body = await response.json();

      assert.equal(body.success, false);

      assert.equal(body.message, "Request origin is not allowed.");

      assert.equal(await User.countDocuments(), 0);

      assert.equal(await UserPreference.countDocuments(), 0);

      assert.equal(await Session.countDocuments(), 0);
    },
  );
});
