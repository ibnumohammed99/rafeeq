const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");

const env = require("../../src/config/env");

const User = require("../../src/models/User");
const Session = require("../../src/models/Session");
const RefreshTokenHistory = require("../../src/models/RefreshTokenHistory");

const { hashRefreshToken } = require("../../src/utils/tokens");
const { setupIntegration } = require("../../test-support/integration");

let integration;

const TEST_PASSWORD = "RafeeqSecurePassword123!";

const getCookies = (response) => response.headers.getSetCookie();

const getCookieValue = (cookies, cookieName) => {
  const cookie = cookies.find((item) => item.startsWith(`${cookieName}=`));

  assert.ok(cookie, `${cookieName} cookie should exist.`);

  return cookie.split(";")[0].slice(cookieName.length + 1);
};

const assertNoAuthCookies = (response) => {
  const cookies = getCookies(response);

  assert.equal(
    cookies.some(
      (cookie) =>
        cookie.startsWith("rafeeq_access=") ||
        cookie.startsWith("rafeeq_refresh="),
    ),
    false,
    "Rejected refresh requests must not issue authentication cookies.",
  );
};

const registerTestUser = async () => {
  const response = await fetch(`${integration.baseUrl}/api/auth/register`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Origin: env.clientUrl,
    },
    body: JSON.stringify({
      name: "Concurrency Test User",
      email: "concurrency.test@example.com",
      password: TEST_PASSWORD,
    }),
  });

  assert.equal(response.status, 201);

  const cookies = getCookies(response);

  const accessToken = getCookieValue(cookies, "rafeeq_access");
  const refreshToken = getCookieValue(cookies, "rafeeq_refresh");

  return {
    accessToken,
    refreshToken,
  };
};

const getCsrfToken = async (accessToken) => {
  const response = await fetch(`${integration.baseUrl}/api/auth/csrf-token`, {
    method: "GET",
    headers: {
      Cookie: `rafeeq_access=${accessToken}`,
    },
  });

  assert.equal(response.status, 200);

  const body = await response.json();

  assert.equal(body.success, true);
  assert.ok(body.data.csrfToken);

  return body.data.csrfToken;
};

const refreshRequest = async (refreshToken, csrfToken) => {
  return fetch(`${integration.baseUrl}/api/auth/refresh`, {
    method: "POST",
    headers: {
      Origin: env.clientUrl,
      "Content-Type": "application/json",
      Cookie: `rafeeq_refresh=${refreshToken}`,
      "X-CSRF-Token": csrfToken,
    },
  });
};

const createRefreshTestContext = async () => {
  await integration.resetDatabase();

  const { accessToken, refreshToken } = await registerTestUser();

  const user = await User.findOne({
    email: "concurrency.test@example.com",
  });

  assert.ok(user, "Test user should exist.");

  const session = await Session.findOne({
    user: user._id,
  }).select("+tokenHash");

  assert.ok(session, "Authentication session should exist.");

  const csrfToken = await getCsrfToken(accessToken);

  return {
    accessToken,
    refreshToken,
    csrfToken,
    session,
    sessionId: session._id,
    originalTokenHash: hashRefreshToken(refreshToken),
  };
};

const assertRejectedRefreshWithoutMutation = async ({
  refreshToken,
  csrfToken,
  sessionId,
  originalTokenHash,
  expectedRevokedAt = null,
}) => {
  const response = await refreshRequest(refreshToken, csrfToken);

  assert.equal(response.status, 401, "The refresh request must be rejected.");

  assertNoAuthCookies(response);

  const session = await Session.findById(sessionId).select("+tokenHash");

  assert.ok(session, "The session should still exist.");

  assert.equal(
    session.tokenHash,
    originalTokenHash,
    "Rejected refresh requests must not rotate the refresh token.",
  );

  assert.equal(
    session.revokedAt?.getTime() ?? null,
    expectedRevokedAt?.getTime() ?? null,
    "The session revocation state must remain unchanged.",
  );

  const historyRecords = await RefreshTokenHistory.find({
    session: sessionId,
  });

  assert.equal(
    historyRecords.length,
    0,
    "Rejected refresh requests must not create token history.",
  );

  return response;
};

before(async () => {
  integration = await setupIntegration();
});

after(async () => {
  await integration?.close();
});

test("Refresh token integration tests", async (t) => {
  await t.test(
    "Revokes the session when the same refresh token is used concurrently",
    async () => {
      await integration.resetDatabase();

      const { accessToken, refreshToken } = await registerTestUser();

      const user = await User.findOne({
        email: "concurrency.test@example.com",
      });

      assert.ok(user, "Test user should exist.");

      const originalSession = await Session.findOne({
        user: user._id,
      }).select("+tokenHash");

      assert.ok(originalSession, "Authentication session should exist.");

      const originalSessionId = originalSession._id;
      const originalTokenHash = hashRefreshToken(refreshToken);

      assert.equal(originalSession.tokenHash, originalTokenHash);

      const csrfToken = await getCsrfToken(accessToken);

      const responses = await Promise.all([
        refreshRequest(refreshToken, csrfToken),
        refreshRequest(refreshToken, csrfToken),
      ]);

      const responseBodies = await Promise.all(
        responses.map((response) => response.json()),
      );

      const statuses = responses.map((response) => response.status);

      assert.equal(
        statuses.filter((status) => status === 200).length,
        1,
        "Exactly one concurrent refresh request should succeed.",
      );

      assert.equal(
        statuses.filter((status) => status === 401).length,
        1,
        "Exactly one concurrent refresh request should be rejected.",
      );

      const successfulIndex = statuses.indexOf(200);
      const rejectedIndex = statuses.indexOf(401);

      assert.equal(responseBodies[successfulIndex].success, true);
      assert.equal(responseBodies[rejectedIndex].success, false);

      const successfulCookies = getCookies(responses[successfulIndex]);

      const newAccessToken = getCookieValue(successfulCookies, "rafeeq_access");

      const newRefreshToken = getCookieValue(
        successfulCookies,
        "rafeeq_refresh",
      );

      assert.match(newRefreshToken, /^[A-Za-z0-9_-]{43}$/);
      assert.notEqual(newRefreshToken, refreshToken);

      const historyRecords = await RefreshTokenHistory.find({
        session: originalSessionId,
      }).select("+tokenHash");

      const originalTokenHistory = historyRecords.filter(
        (record) => record.tokenHash === originalTokenHash,
      );

      assert.equal(originalTokenHistory.length, 1);

      const finalSession =
        await Session.findById(originalSessionId).select("+tokenHash");

      assert.ok(finalSession);

      assert.notEqual(finalSession.tokenHash, originalTokenHash);

      assert.equal(finalSession.tokenHash, hashRefreshToken(newRefreshToken));

      assert.ok(
        finalSession.revokedAt,
        "The session should be revoked after replay detection.",
      );

      const meResponse = await fetch(`${integration.baseUrl}/api/auth/me`, {
        method: "GET",
        headers: {
          Cookie: `rafeeq_access=${newAccessToken}`,
        },
      });

      assert.equal(meResponse.status, 401);

      const retryResponse = await refreshRequest(newRefreshToken, csrfToken);

      assert.equal(retryResponse.status, 401);

      const finalCheck = await Session.findById(originalSessionId);

      assert.ok(finalCheck.revokedAt);
    },
  );

  await t.test(
    "Successfully rotates a refresh token during normal refresh",
    async () => {
      await integration.resetDatabase();

      const { accessToken, refreshToken } = await registerTestUser();

      const user = await User.findOne({
        email: "concurrency.test@example.com",
      });

      assert.ok(user);

      const originalSession = await Session.findOne({
        user: user._id,
      }).select("+tokenHash");

      assert.ok(originalSession);

      const originalSessionId = originalSession._id;
      const originalTokenHash = hashRefreshToken(refreshToken);

      assert.equal(originalSession.tokenHash, originalTokenHash);

      const csrfToken = await getCsrfToken(accessToken);

      const firstResponse = await refreshRequest(refreshToken, csrfToken);

      assert.equal(firstResponse.status, 200);

      const firstBody = await firstResponse.json();

      assert.equal(firstBody.success, true);

      const firstCookies = getCookies(firstResponse);

      const firstAccessToken = getCookieValue(firstCookies, "rafeeq_access");

      const firstRefreshToken = getCookieValue(firstCookies, "rafeeq_refresh");

      assert.match(firstRefreshToken, /^[A-Za-z0-9_-]{43}$/);
      assert.notEqual(firstRefreshToken, refreshToken);

      const firstUpdatedSession =
        await Session.findById(originalSessionId).select("+tokenHash");

      assert.ok(firstUpdatedSession);
      assert.equal(firstUpdatedSession.revokedAt, null);

      assert.equal(
        firstUpdatedSession.tokenHash,
        hashRefreshToken(firstRefreshToken),
      );

      const firstHistory = await RefreshTokenHistory.find({
        session: originalSessionId,
      }).select("+tokenHash");

      assert.equal(firstHistory.length, 1);
      assert.equal(firstHistory[0].tokenHash, originalTokenHash);

      const meResponse = await fetch(`${integration.baseUrl}/api/auth/me`, {
        method: "GET",
        headers: {
          Cookie: `rafeeq_access=${firstAccessToken}`,
        },
      });

      assert.equal(meResponse.status, 200);

      const secondResponse = await refreshRequest(firstRefreshToken, csrfToken);

      assert.equal(secondResponse.status, 200);

      const secondBody = await secondResponse.json();

      assert.equal(secondBody.success, true);

      const secondCookies = getCookies(secondResponse);

      const secondAccessToken = getCookieValue(secondCookies, "rafeeq_access");

      const secondRefreshToken = getCookieValue(
        secondCookies,
        "rafeeq_refresh",
      );

      assert.match(secondRefreshToken, /^[A-Za-z0-9_-]{43}$/);
      assert.notEqual(secondRefreshToken, firstRefreshToken);

      const finalSession =
        await Session.findById(originalSessionId).select("+tokenHash");

      assert.ok(finalSession);

      assert.equal(finalSession.revokedAt, null);

      assert.equal(
        finalSession.tokenHash,
        hashRefreshToken(secondRefreshToken),
      );

      const secondMeResponse = await fetch(
        `${integration.baseUrl}/api/auth/me`,
        {
          method: "GET",
          headers: {
            Cookie: `rafeeq_access=${secondAccessToken}`,
          },
        },
      );

      assert.equal(secondMeResponse.status, 200);

      const finalHistory = await RefreshTokenHistory.find({
        session: originalSessionId,
      }).select("+tokenHash");

      assert.equal(finalHistory.length, 2);

      const recordedHashes = finalHistory.map((record) => record.tokenHash);

      assert.ok(recordedHashes.includes(originalTokenHash));

      assert.ok(recordedHashes.includes(hashRefreshToken(firstRefreshToken)));
    },
  );

  await t.test(
    "Detects refresh-token replay and revokes the compromised session",
    async () => {
      await integration.resetDatabase();

      const { accessToken, refreshToken } = await registerTestUser();

      const user = await User.findOne({
        email: "concurrency.test@example.com",
      });

      assert.ok(user);

      const originalSession = await Session.findOne({
        user: user._id,
      }).select("+tokenHash");

      assert.ok(originalSession);

      const originalSessionId = originalSession._id;
      const originalTokenHash = hashRefreshToken(refreshToken);

      assert.equal(originalSession.tokenHash, originalTokenHash);

      const csrfToken = await getCsrfToken(accessToken);

      const firstResponse = await refreshRequest(refreshToken, csrfToken);

      assert.equal(
        firstResponse.status,
        200,
        "The initial refresh request should succeed.",
      );

      const firstBody = await firstResponse.json();

      assert.equal(firstBody.success, true);

      const firstCookies = getCookies(firstResponse);

      const newAccessToken = getCookieValue(firstCookies, "rafeeq_access");

      const newRefreshToken = getCookieValue(firstCookies, "rafeeq_refresh");

      assert.notEqual(newRefreshToken, refreshToken);

      const initialMeResponse = await fetch(
        `${integration.baseUrl}/api/auth/me`,
        {
          method: "GET",
          headers: {
            Cookie: `rafeeq_access=${newAccessToken}`,
          },
        },
      );

      assert.equal(initialMeResponse.status, 200);

      const replayResponse = await refreshRequest(refreshToken, csrfToken);

      assert.equal(
        replayResponse.status,
        401,
        "A previously consumed refresh token must be rejected.",
      );

      const historyRecords = await RefreshTokenHistory.find({
        session: originalSessionId,
      }).select("+tokenHash");

      assert.equal(historyRecords.length, 1);
      assert.equal(historyRecords[0].tokenHash, originalTokenHash);

      const revokedSession =
        await Session.findById(originalSessionId).select("+tokenHash");

      assert.ok(revokedSession);

      assert.ok(
        revokedSession.revokedAt,
        "The session must be revoked after refresh-token replay.",
      );

      assert.equal(revokedSession.tokenHash, hashRefreshToken(newRefreshToken));

      const invalidatedMeResponse = await fetch(
        `${integration.baseUrl}/api/auth/me`,
        {
          method: "GET",
          headers: {
            Cookie: `rafeeq_access=${newAccessToken}`,
          },
        },
      );

      assert.equal(invalidatedMeResponse.status, 401);

      const latestRefreshResponse = await refreshRequest(
        newRefreshToken,
        csrfToken,
      );

      assert.equal(latestRefreshResponse.status, 401);

      const finalSession = await Session.findById(originalSessionId);

      assert.ok(finalSession.revokedAt);
    },
  );

  await t.test(
    "Rejects invalid CSRF tokens without modifying the session",
    async () => {
      await integration.resetDatabase();

      const { accessToken, refreshToken } = await registerTestUser();

      const user = await User.findOne({
        email: "concurrency.test@example.com",
      });

      assert.ok(user);

      const originalSession = await Session.findOne({
        user: user._id,
      }).select("+tokenHash");

      assert.ok(originalSession);

      const originalSessionId = originalSession._id;
      const originalTokenHash = hashRefreshToken(refreshToken);

      assert.equal(originalSession.tokenHash, originalTokenHash);

      const csrfToken = await getCsrfToken(accessToken);

      // Missing CSRF token.
      const missingCsrfResponse = await fetch(
        `${integration.baseUrl}/api/auth/refresh`,
        {
          method: "POST",
          headers: {
            Origin: env.clientUrl,
            Cookie: `rafeeq_refresh=${refreshToken}`,
          },
        },
      );

      assert.equal(
        missingCsrfResponse.status,
        403,
        "Refresh without a CSRF token must be rejected.",
      );

      // Invalid CSRF token.
      const invalidCsrfResponse = await refreshRequest(
        refreshToken,
        "invalid-csrf-token",
      );

      assert.equal(
        invalidCsrfResponse.status,
        403,
        "Refresh with an invalid CSRF token must be rejected.",
      );

      // Failed requests must not modify the session.
      const unchangedSession =
        await Session.findById(originalSessionId).select("+tokenHash");

      assert.ok(unchangedSession);

      assert.equal(unchangedSession.revokedAt, null);

      assert.equal(
        unchangedSession.tokenHash,
        originalTokenHash,
        "Invalid CSRF attempts must not rotate the refresh token.",
      );

      // No history records should exist yet.
      const historyRecords = await RefreshTokenHistory.find({
        session: originalSessionId,
      });

      assert.equal(
        historyRecords.length,
        0,
        "Invalid CSRF attempts must not create refresh-token history.",
      );

      // A legitimate request must still succeed.
      const validResponse = await refreshRequest(refreshToken, csrfToken);

      assert.equal(validResponse.status, 200);

      const validBody = await validResponse.json();

      assert.equal(validBody.success, true);

      const validCookies = getCookies(validResponse);

      const newRefreshToken = getCookieValue(validCookies, "rafeeq_refresh");

      assert.notEqual(newRefreshToken, refreshToken);

      // Verify successful rotation.
      const finalSession =
        await Session.findById(originalSessionId).select("+tokenHash");

      assert.ok(finalSession);

      assert.equal(finalSession.revokedAt, null);

      assert.equal(finalSession.tokenHash, hashRefreshToken(newRefreshToken));

      // Only the successful refresh should create history.
      const finalHistory = await RefreshTokenHistory.find({
        session: originalSessionId,
      }).select("+tokenHash");

      assert.equal(finalHistory.length, 1);

      assert.equal(finalHistory[0].tokenHash, originalTokenHash);
    },
  );

  await t.test(
    "Rejects refresh when the idle session expiration has passed",
    async () => {
      const { refreshToken, csrfToken, sessionId, originalTokenHash } =
        await createRefreshTestContext();

      const expiredAt = new Date(Date.now() - 60_000);

      const updateResult = await Session.updateOne(
        { _id: sessionId },
        {
          $set: {
            expiresAt: expiredAt,
          },
        },
      );

      assert.equal(updateResult.matchedCount, 1);

      const expiredSession = await Session.findById(sessionId);

      assert.ok(expiredSession);
      assert.ok(expiredSession.expiresAt <= new Date());

      await assertRejectedRefreshWithoutMutation({
        refreshToken,
        csrfToken,
        sessionId,
        originalTokenHash,
      });
    },
  );

  await t.test(
    "Rejects refresh when the absolute session lifetime has expired",
    async () => {
      const { refreshToken, csrfToken, sessionId, originalTokenHash } =
        await createRefreshTestContext();

      const now = Date.now();

      const expiredAbsoluteExpiry = new Date(now - 60_000);
      const futureIdleExpiry = new Date(now + 60_000);

      // Deliberately create a boundary fixture where idle expiry is still
      // in the future but absolute expiry has passed. This isolates the
      // absoluteExpiresAt condition in the refresh query.
      const updateResult = await Session.updateOne(
        { _id: sessionId },
        {
          $set: {
            expiresAt: futureIdleExpiry,
            absoluteExpiresAt: expiredAbsoluteExpiry,
          },
        },
      );

      assert.equal(updateResult.matchedCount, 1);

      const expiredSession = await Session.findById(sessionId);

      assert.ok(expiredSession);
      assert.ok(expiredSession.expiresAt > new Date());
      assert.ok(expiredSession.absoluteExpiresAt <= new Date());

      await assertRejectedRefreshWithoutMutation({
        refreshToken,
        csrfToken,
        sessionId,
        originalTokenHash,
      });
    },
  );

  await t.test(
    "Rejects refresh when the session has been manually revoked",
    async () => {
      const { refreshToken, csrfToken, sessionId, originalTokenHash } =
        await createRefreshTestContext();

      const revokedAt = new Date();

      const updateResult = await Session.updateOne(
        { _id: sessionId },
        {
          $set: {
            revokedAt,
          },
        },
      );

      assert.equal(updateResult.matchedCount, 1);

      const revokedSession = await Session.findById(sessionId);

      assert.ok(revokedSession);
      assert.ok(revokedSession.revokedAt);
      assert.ok(revokedSession.expiresAt > new Date());
      assert.ok(revokedSession.absoluteExpiresAt > new Date());

      await assertRejectedRefreshWithoutMutation({
        refreshToken,
        csrfToken,
        sessionId,
        originalTokenHash,
        expectedRevokedAt: revokedAt,
      });
    },
  );
});
